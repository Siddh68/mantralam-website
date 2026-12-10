/**
 * Mantra Lam live catalogue API (Cloudflare Worker, free plan).
 *
 * The website reads its Drive-backed catalogue from here at page load, so Drive
 * changes reach the site without republishing it.
 *
 *   GET  /v1/media-manifest        approved Drive media per collection (public)
 *   GET  /v1/catalogue-products    catalogue designs from the PDFs (public)
 *   GET  /v1/product-media         Drive media matched to store products (public)
 *   GET  /v1/health                version + last Drive check (public)
 *   GET  /v1/engine/state          engine state (ENGINE_TOKEN)
 *   POST /v1/engine/publish        engine publishes a checked snapshot (ENGINE_TOKEN)
 *   POST /v1/engine/rollback       restore the previous snapshot (ENGINE_TOKEN)
 *   PUT  /v1/engine/image?path=    store a small catalogue swatch crop (ENGINE_TOKEN)
 *   GET  /v1/img/<path>            serve a stored swatch crop (public)
 *
 * Every minute a cron asks Drive "what was created or changed since the last
 * check?" inside the allowlisted folders only. If anything turned up, it starts
 * the cataloguing job on GitHub Actions (AI description + cross-checks), which
 * publishes back here. Secrets live only in this Worker's encrypted settings:
 * GOOGLE_API_KEY (Drive read-only), GITHUB_TOKEN (dispatch only), ENGINE_TOKEN.
 * The Worker never proxies arbitrary Drive files and never lists anything
 * outside the folder allowlist the engine publishes.
 */
export interface Env {
  DB: D1Database;
  GOOGLE_API_KEY: string;
  GITHUB_TOKEN: string;
  GITHUB_REPO: string; // "owner/name"
  ENGINE_TOKEN: string;
  ALLOWED_ORIGINS: string; // comma separated
}

const PUBLIC_DOCS = ['media-manifest', 'catalogue-products', 'product-media'] as const;
type PublicDoc = (typeof PUBLIC_DOCS)[number];
const DISPATCH_COOLDOWN_MS = 3 * 60 * 1000;

async function getDoc(env: Env, key: string): Promise<string | null> {
  const row = await env.DB.prepare('SELECT value FROM docs WHERE key = ?').bind(key).first<{ value: string }>();
  return row ? row.value : null;
}
async function setDoc(env: Env, key: string, value: string) {
  await env.DB.prepare('INSERT INTO docs (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at')
    .bind(key, value, new Date().toISOString())
    .run();
}

function cors(req: Request, env: Env): Record<string, string> {
  const origin = req.headers.get('Origin') || '';
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const ok = allowed.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  return ok ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {};
}

function json(body: unknown, status = 200, extra: Record<string, string> = {}) {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...extra },
  });
}

function authed(req: Request, env: Env) {
  const h = req.headers.get('Authorization') || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!env.ENGINE_TOKEN || token.length !== env.ENGINE_TOKEN.length) return false;
  let diff = 0;
  for (let i = 0; i < token.length; i++) diff |= token.charCodeAt(i) ^ env.ENGINE_TOKEN.charCodeAt(i);
  return diff === 0;
}

async function serveDoc(req: Request, env: Env, ctx: ExecutionContext, name: PublicDoc) {
  const version = (await getDoc(env, 'version')) || '0';
  const cacheKey = new Request(`https://cache.internal/${name}?v=${version}`);
  const cache = caches.default;
  let res = await cache.match(cacheKey);
  if (!res) {
    const body = await getDoc(env, `pub:${name}`);
    if (!body) return json({ error: 'not published yet' }, 404, cors(req, env));
    res = json(body, 200, { 'Cache-Control': 'public, max-age=60', 'X-Catalogue-Version': version });
    ctx.waitUntil(cache.put(cacheKey, res.clone()));
  }
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(cors(req, env))) out.headers.set(k, v);
  out.headers.set('Cache-Control', 'public, max-age=60');
  return out;
}

async function publish(req: Request, env: Env) {
  const body = (await req.json()) as { docs: Partial<Record<PublicDoc, unknown>>; state?: unknown; folders?: string[]; note?: string };
  if (!body || typeof body !== 'object' || !body.docs) return json({ error: 'bad body' }, 400);
  const version = String(Date.now());
  const prevVersion = (await getDoc(env, 'version')) || '';
  for (const name of PUBLIC_DOCS) {
    if (body.docs[name] === undefined) continue;
    const prev = await getDoc(env, `pub:${name}`);
    if (prev) await setDoc(env, `prev:${name}`, prev);
    await setDoc(env, `pub:${name}`, JSON.stringify(body.docs[name]));
  }
  if (body.state !== undefined) await setDoc(env, 'engine:state', JSON.stringify(body.state));
  if (Array.isArray(body.folders)) await setDoc(env, 'watch:folders', JSON.stringify(body.folders));
  await setDoc(env, 'prev:version', prevVersion);
  await setDoc(env, 'version', version);
  await setDoc(env, 'engine:pending', '');
  await env.DB.prepare('INSERT INTO log (at, kind, detail) VALUES (?, ?, ?)').bind(new Date().toISOString(), 'publish', body.note || '').run();
  return json({ ok: true, version });
}

async function rollback(env: Env) {
  for (const name of PUBLIC_DOCS) {
    const prev = await getDoc(env, `prev:${name}`);
    if (prev) await setDoc(env, `pub:${name}`, prev);
  }
  await setDoc(env, 'version', String(Date.now()));
  await env.DB.prepare('INSERT INTO log (at, kind, detail) VALUES (?, ?, ?)').bind(new Date().toISOString(), 'rollback', '').run();
  return json({ ok: true });
}

/** Ask Drive for files created/changed since `since` inside the given folders.
 *  An API key may only ask about one folder per query, so the folders are queried in parallel. */
async function driveChangesSince(env: Env, folders: string[], since: string) {
  type F = { id: string; name: string; mimeType: string; modifiedTime: string };
  const lists = await Promise.all(folders.map(async (folder) => {
    const url = new URL('https://www.googleapis.com/drive/v3/files');
    url.searchParams.set('q', `'${folder.replace(/[^\w-]/g, '')}' in parents and (modifiedTime > '${since}' or createdTime > '${since}')`);
    url.searchParams.set('fields', 'files(id,name,mimeType,modifiedTime)');
    url.searchParams.set('pageSize', '100');
    url.searchParams.set('key', env.GOOGLE_API_KEY);
    const res = await fetch(url.toString());
    if (res.status === 404 || res.status === 403) return [] as F[]; // folder removed or unshared: the job will notice
    if (!res.ok) throw new Error(`drive ${res.status}`);
    return ((await res.json()) as { files?: F[] }).files || [];
  }));
  return lists.flat();
}

async function dispatch(env: Env, reason: string, files: string[]) {
  const res = await fetch(`https://api.github.com/repos/${env.GITHUB_REPO}/dispatches`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'mantralam-live-catalogue',
    },
    body: JSON.stringify({ event_type: 'drive-changed', client_payload: { reason, files: files.slice(0, 50) } }),
  });
  if (!res.ok && res.status !== 204) throw new Error(`dispatch ${res.status}`);
}

const FOLDERS_PER_RUN = 35; // free plan: ~50 outside requests per run

async function watch(env: Env) {
  const folders = JSON.parse((await getDoc(env, 'watch:folders')) || '[]') as string[];
  if (!folders.length || !env.GOOGLE_API_KEY) return;
  const now = new Date();
  // folders are checked in turns (a full pass every few minutes); each pass looks back to
  // 2 minutes before the previous pass began, so nothing slips between passes
  let cursor = Number((await getDoc(env, 'watch:cursor')) || '0');
  if (cursor >= folders.length) cursor = 0;
  let passStart = (await getDoc(env, 'watch:passStart')) || now.toISOString();
  const last = (await getDoc(env, 'watch:since')) || new Date(now.getTime() - 10 * 60 * 1000).toISOString();
  const since = new Date(new Date(last).getTime() - 2 * 60 * 1000).toISOString().replace(/\.\d+Z$/, 'Z');
  if (cursor === 0) passStart = now.toISOString();
  const slice = folders.slice(cursor, cursor + FOLDERS_PER_RUN);
  const changed = await driveChangesSince(env, slice, since);
  const seen = new Set(JSON.parse((await getDoc(env, 'watch:seen')) || '[]') as string[]);
  const fresh = changed.filter((f) => !seen.has(`${f.id}@${f.modifiedTime}`));
  let held = false;
  if (fresh.length) {
    const pending = (await getDoc(env, 'engine:pending')) || '';
    if (!pending || now.getTime() - Number(pending) > DISPATCH_COOLDOWN_MS) {
      await dispatch(env, `${fresh.length} Drive item(s) changed`, fresh.map((f) => f.id));
      await setDoc(env, 'engine:pending', String(now.getTime()));
      await env.DB.prepare('INSERT INTO log (at, kind, detail) VALUES (?, ?, ?)')
        .bind(now.toISOString(), 'dispatch', fresh.map((f) => f.name).join(', ').slice(0, 500))
        .run();
      for (const f of fresh) seen.add(`${f.id}@${f.modifiedTime}`);
      await setDoc(env, 'watch:seen', JSON.stringify([...seen].slice(-500)));
    } else held = true; // the cooldown holds it back: this slice is checked again next minute
  }
  if (held) return;
  const next = cursor + FOLDERS_PER_RUN;
  if (next >= folders.length) {
    await setDoc(env, 'watch:since', passStart); // a full pass is done
    await setDoc(env, 'watch:cursor', '0');
  } else {
    await setDoc(env, 'watch:cursor', String(next));
  }
  await setDoc(env, 'watch:passStart', passStart);
  await setDoc(env, 'watch:checked', now.toISOString());
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') {
      return new Response(null, { headers: { ...cors(req, env), 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Max-Age': '86400' } });
    }
    const m = url.pathname.match(/^\/v1\/(media-manifest|catalogue-products|product-media)(\.json)?$/);
    if (m && req.method === 'GET') return serveDoc(req, env, ctx, m[1] as PublicDoc);
    const img = url.pathname.match(/^\/v1\/img\/(catalogue\/[\w.\/-]+\.webp)$/);
    if (img && req.method === 'GET') {
      const b64 = await getDoc(env, `img:${img[1]}`);
      if (!b64) return json({ error: 'not found' }, 404);
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      return new Response(bytes, { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=86400', ...cors(req, env) } });
    }
    if (url.pathname === '/v1/health') {
      const [version, since, pending] = await Promise.all([getDoc(env, 'version'), getDoc(env, 'watch:checked'), getDoc(env, 'engine:pending')]);
      return json({ ok: true, version, lastDriveCheck: since, jobRunning: Boolean(pending) }, 200, cors(req, env));
    }
    if (url.pathname.startsWith('/v1/engine/')) {
      if (!authed(req, env)) return json({ error: 'unauthorised' }, 401);
      if (url.pathname === '/v1/engine/state' && req.method === 'GET') return json((await getDoc(env, 'engine:state')) || '{}');
      if (url.pathname === '/v1/engine/publish' && req.method === 'POST') return publish(req, env);
      if (url.pathname === '/v1/engine/rollback' && req.method === 'POST') return rollback(env);
      if (url.pathname === '/v1/engine/image' && req.method === 'PUT') {
        const path = url.searchParams.get('path') || '';
        if (!/^catalogue\/[\w.\/-]+\.webp$/.test(path) || path.includes('..')) return json({ error: 'bad path' }, 400);
        const buf = new Uint8Array(await req.arrayBuffer());
        if (!buf.length || buf.length > 600_000) return json({ error: 'bad size' }, 400);
        let bin = '';
        for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
        await setDoc(env, `img:${path}`, btoa(bin));
        return json({ ok: true });
      }
      if (url.pathname === '/v1/engine/log' && req.method === 'GET') {
        const rows = await env.DB.prepare('SELECT at, kind, detail FROM log ORDER BY at DESC LIMIT 50').all();
        return json(rows.results);
      }
    }
    return json({ error: 'not found' }, 404);
  },

  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(
      watch(env).catch(async (err) => {
        await env.DB.prepare('INSERT INTO log (at, kind, detail) VALUES (?, ?, ?)').bind(new Date().toISOString(), 'error', String(err).slice(0, 300)).run();
      }),
    );
  },
};
