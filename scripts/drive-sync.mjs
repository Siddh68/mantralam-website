#!/usr/bin/env node
/**
 * Mantra Lam — Google Drive media sync
 * ------------------------------------
 * Recursively enumerates the two product-library folders by DIRECT PARENT ->
 * CHILD listing (never search), and writes:
 *
 *   scripts/.cache/drive-inventory.json   full raw inventory + resumable crawl state (git-ignored)
 *   scripts/reports/drive-sync-report.md  human report: counts, new / changed / missing, duplicates
 *   src/data/media-manifest.json          lightweight, APPROVED-ONLY manifest the website ships
 *
 * Two modes:
 *   1. Public mode (default, no credential): reads Google's public folder listing for
 *      link-shared folders. Gives id, name, type, path, modified date.
 *   2. API mode: set GOOGLE_API_KEY (a free Google Cloud key restricted to the Drive API)
 *      in your shell. Adds exact size, mimeType, md5 checksum and full timestamps.
 *      The key is read from the environment on THIS machine only and is never written
 *      to any output file or shipped with the website.
 *
 * Usage (from the website folder):
 *   node scripts/drive-sync.mjs            # crawl (resumes if interrupted), then build manifest
 *   node scripts/drive-sync.mjs --fresh    # discard previous crawl state and start over
 *   node scripts/drive-sync.mjs --manifest # rebuild manifest + report from cached inventory only
 *
 * Nothing is ever deleted from the website automatically: files that disappear from
 * Drive are reported under "Missing since last sync" for a human to review.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE_DIR = path.join(ROOT, 'scripts', '.cache');
const REPORT_DIR = path.join(ROOT, 'scripts', 'reports');
const STATE_FILE = path.join(CACHE_DIR, 'drive-inventory.json');
const MANIFEST_FILE = path.join(ROOT, 'public', 'data', 'media-manifest.json');
const RULES_FILE = path.join(ROOT, 'scripts', 'drive-mapping.json');

const ROOTS = [
  { id: '1Zxxj9TKG84O8l2Uw97O3AQG5pL4vHtvM', label: 'MANTRALAM E-CATALOGUE 2024-25' },
  { id: '1L3EJX_BD8D96yjPbAbzLyYClO1nFSGj4', label: 'Mantralam@MDWORLD' },
];

const args = new Set(process.argv.slice(2));
const API_KEY = process.env.GOOGLE_API_KEY || '';
const UA = 'Mozilla/5.0 (compatible; MantraLamCatalogueSync/1.0)';
const CONCURRENCY = 4;

fs.mkdirSync(CACHE_DIR, { recursive: true });
fs.mkdirSync(REPORT_DIR, { recursive: true });

// ---------------------------------------------------------------- helpers
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchWithRetry(url, tries = 5) {
  let wait = 800;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA } });
      if (res.ok) return res;
      if (res.status === 403 || res.status === 429 || res.status >= 500) {
        await sleep(wait);
        wait *= 2;
        continue;
      }
      throw new Error(`HTTP ${res.status} for ${url.replace(/key=[^&]+/, 'key=***')}`);
    } catch (e) {
      if (i === tries - 1) throw e;
      await sleep(wait);
      wait *= 2;
    }
  }
  throw new Error('retries exhausted');
}

const decode = (s) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');

const EXT_MIME = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif',
  heic: 'image/heic', tif: 'image/tiff', tiff: 'image/tiff', bmp: 'image/bmp',
  mp4: 'video/mp4', mov: 'video/quicktime', m4v: 'video/mp4', webm: 'video/webm', avi: 'video/x-msvideo', mkv: 'video/x-matroska',
  pdf: 'application/pdf',
};
const extOf = (name) => (name.match(/\.([a-z0-9]{2,5})$/i)?.[1] || '').toLowerCase();

function classify(name, mime) {
  const m = mime || EXT_MIME[extOf(name)] || '';
  if (m.startsWith('image/')) return 'image';
  if (m.startsWith('video/')) return 'video';
  if (m === 'application/pdf') return 'pdf';
  return 'other';
}

// ---------------------------------------------------------------- listing
async function listPublic(folderId) {
  const res = await fetchWithRetry(`https://drive.google.com/embeddedfolderview?id=${folderId}`);
  const html = await res.text();
  const out = [];
  const re = /<div class="flip-entry" id="entry-([^"]+)"[\s\S]*?<a href="([^"]+)"[\s\S]*?<div class="flip-entry-title">([^<]*)<\/div>[\s\S]*?<div class="flip-entry-last-modified"><div>([^<]*)<\/div>/g;
  let m;
  while ((m = re.exec(html))) {
    const [, id, href, title, modified] = m;
    const isFolder = href.includes('/drive/folders/');
    out.push({ id, name: decode(title), isFolder, modifiedLabel: decode(modified) });
  }
  return out;
}

async function listApi(folderId) {
  const out = [];
  let pageToken = '';
  do {
    const q = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
    const fields = encodeURIComponent('nextPageToken,files(id,name,mimeType,size,md5Checksum,modifiedTime,createdTime)');
    const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=${fields}&pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true&key=${API_KEY}${pageToken ? `&pageToken=${pageToken}` : ''}`;
    const res = await fetchWithRetry(url);
    const json = await res.json();
    for (const f of json.files || []) {
      out.push({
        id: f.id,
        name: f.name,
        isFolder: f.mimeType === 'application/vnd.google-apps.folder',
        mimeType: f.mimeType,
        size: f.size ? Number(f.size) : null,
        md5: f.md5Checksum || null,
        modifiedTime: f.modifiedTime,
      });
    }
    pageToken = json.nextPageToken || '';
  } while (pageToken);
  return out;
}

const listChildren = API_KEY ? listApi : listPublic;

// ---------------------------------------------------------------- crawl (resumable)
function loadState() {
  if (args.has('--fresh') || !fs.existsSync(STATE_FILE)) return null;
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  } catch {
    return null;
  }
}

function saveState(state) {
  const tmp = STATE_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state));
  fs.renameSync(tmp, STATE_FILE);
}

async function crawl() {
  const prev = loadState();
  const resuming = prev && prev.status === 'running';
  const state = resuming
    ? prev
    : {
        status: 'running',
        mode: API_KEY ? 'api' : 'public',
        startedAt: new Date().toISOString(),
        queue: ROOTS.map((r) => ({ id: r.id, path: [r.label], root: r.label })),
        done: [],
        folders: {},
        files: {},
        previousFiles: prev?.files || prev?.previousFiles || {},
        // files Google already served publicly stay available; only unknown / refused ones are rechecked
        available: Object.fromEntries(Object.entries(prev?.available || {}).filter(([, v]) => v === true)),
      };
  if (resuming) console.log(`Resuming crawl: ${state.done.length} folders done, ${state.queue.length} queued`);

  const doneSet = new Set(state.done);
  let lastSave = Date.now();

  async function worker() {
    while (state.queue.length) {
      const item = state.queue.shift();
      if (doneSet.has(item.id)) continue;
      let children;
      try {
        children = await listChildren(item.id);
      } catch (e) {
        console.warn(`  ! could not list ${item.path.join(' / ')}: ${e.message}`);
        state.queue.push(item); // retry later in this or the next run
        await sleep(2000);
        if (state.queue.length === 1) return;
        continue;
      }
      state.folders[item.id] = { id: item.id, path: item.path, root: item.root, childCount: children.length };
      for (const c of children) {
        if (c.isFolder) {
          if (!doneSet.has(c.id)) state.queue.push({ id: c.id, path: [...item.path, c.name], root: item.root });
        } else {
          state.files[c.id] = {
            id: c.id,
            name: c.name,
            folderId: item.id,
            path: item.path,
            root: item.root,
            mimeType: c.mimeType || EXT_MIME[extOf(c.name)] || null,
            kind: classify(c.name, c.mimeType),
            size: c.size ?? null,
            md5: c.md5 ?? null,
            modified: c.modifiedTime || c.modifiedLabel || null,
          };
        }
      }
      doneSet.add(item.id);
      state.done.push(item.id);
      process.stdout.write(`\r  folders ${state.done.length}  files ${Object.keys(state.files).length}  queued ${state.queue.length}     `);
      if (Date.now() - lastSave > 3000) {
        saveState(state);
        lastSave = Date.now();
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  process.stdout.write('\n');
  state.status = 'complete';
  state.finishedAt = new Date().toISOString();
  saveState(state);
  return state;
}

// ---------------------------------------------------------------- mapping
// scripts/drive-mapping.json holds the HUMAN-APPROVED rules: which collection folders are
// public catalogue material, which category they belong to, and per-folder notes.
// Folders without a rule are reported as "unmapped" and never published.
function loadRules() {
  const rules = fs.existsSync(RULES_FILE) ? JSON.parse(fs.readFileSync(RULES_FILE, 'utf8')) : { collections: [] };
  // the Drive engine adds AI-approved new folders and files it rejected (prices, non-product)
  const extra = process.env.ENGINE_EXTRA_RULES;
  if (extra && fs.existsSync(extra)) rules.collections = [...rules.collections, ...JSON.parse(fs.readFileSync(extra, 'utf8'))];
  const ex = process.env.ENGINE_EXCLUDE_IDS;
  rules.excludeIds = new Set(ex && fs.existsSync(ex) ? JSON.parse(fs.readFileSync(ex, 'utf8')) : []);
  return rules;
}

function ruleFor(file, rules) {
  // most specific rule wins: match on the longest folder-path prefix
  let best = null;
  for (const r of rules.collections) {
    const p = r.path;
    const fp = file.path.slice(0, p.length);
    if (p.length <= file.path.length && p.every((seg, i) => seg.trim().toLowerCase() === fp[i].trim().toLowerCase())) {
      if (!best || p.length > best.path.length) best = r;
    }
  }
  return best;
}

// Design codes such as ML-8356, MN 33, RTX-01, 8356 SF are only taken from the FILE NAME
// and flagged as "unverified" unless a rule supplies the product list.
function guessCode(name) {
  const base = name.replace(/\.[a-z0-9]+$/i, '');
  const m = base.match(/\b([A-Z]{1,5})[\s-]?(\d{2,5}[A-Z]?)\b/) || base.match(/\b(\d{3,5})\b/);
  if (!m) return null;
  return m[2] ? `${m[1]}-${m[2]}` : m[1];
}

async function buildManifest(state) {
  const rules = loadRules();
  const globalExclude = rules.excludeNames ? new RegExp(rules.excludeNames, 'i') : null;
  const files = Object.values(state.files);

  // duplicates: same md5 (API mode) or same name+size fallback
  const dupKey = (f) => f.md5 || (f.size ? `${f.name.toLowerCase()}|${f.size}` : null);
  const groups = new Map();
  for (const f of files) {
    const k = dupKey(f);
    if (!k) continue;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(f);
  }
  const duplicates = [...groups.values()].filter((g) => g.length > 1);
  // keep the copy that sits in a published folder (deepest rule first); drop the other copies
  const keepScore = (f) => { const r = ruleFor(f, rules); return r && r.publish !== false ? r.path.length + 1 : 0; };
  for (const g of duplicates) g.sort((x, y) => keepScore(y) - keepScore(x));
  const dupIds = new Set(duplicates.flatMap((g) => g.slice(1).map((f) => f.id)));

  const collections = new Map();
  const excluded = [];
  const unmapped = new Map();
  const skippedKinds = {};
  for (const f of files) {
    if (f.kind === 'other') {
      skippedKinds[extOf(f.name) || '(none)'] = (skippedKinds[extOf(f.name) || '(none)'] || 0) + 1;
      continue;
    }
    const r = ruleFor(f, rules);
    if (!r || r.publish === false) {
      const key = f.path.join(' / ');
      unmapped.set(key, (unmapped.get(key) || 0) + 1);
      continue;
    }
    if (dupIds.has(f.id)) continue;
    if (rules.excludeIds.has(f.id)) { excluded.push(f); continue; }
    // never publish dealer/price media; rules can narrow further with include/exclude patterns
    if (globalExclude && globalExclude.test(f.name) && !(r.include && new RegExp(r.include, 'i').test(f.name))) { excluded.push(f); continue; }
    if (r.include && !new RegExp(r.include, 'i').test(f.name)) { excluded.push(f); continue; }
    if (r.exclude && new RegExp(r.exclude, 'i').test(f.name)) { excluded.push(f); continue; }
    if (r.kinds && !r.kinds.includes(f.kind)) { excluded.push(f); continue; }
    if (!collections.has(r.slug)) {
      collections.set(r.slug, {
        slug: r.slug,
        name: r.name,
        category: r.category,
        brand: r.brand || 'Mantra Lam',
        note: r.note || null,
        review: !!r.review,
        cover: r.cover || null,
        pdfKeyword: r.pdfKeyword || null,
        source: r.path.join(' / '),
        media: [],
      });
    }
    collections.get(r.slug).media.push({
      id: f.id,
      kind: f.kind,
      name: f.name,
      code: guessCode(f.name),
      folder: f.path.slice(r.path.length).join(' / ') || null,
      size: f.size,
      modified: f.modified,
    });
  }
  // availability: some Drive files are not link-shared or still processing; Google answers 404
  state.available = state.available || {};
  const toCheck = [...collections.values()].flatMap((c) => c.media).filter((m) => state.available[m.id] === undefined);
  let ci = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (ci < toCheck.length) {
      const m = toCheck[ci++];
      // images must have a web rendition (lh3); PDFs/videos only need the public viewer page
      // (large PDFs never get a thumbnail, but /preview plays them fine)
      // only a definite answer counts: throttling (429) or server errors leave the file as it was
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          if (m.kind !== 'image' && API_KEY) {
            // with an API key Drive answers directly: a key only sees files shared by link
            const api = await fetch(`https://www.googleapis.com/drive/v3/files/${m.id}?fields=id&supportsAllDrives=true&key=${API_KEY}`);
            if (api.status === 200) { state.available[m.id] = true; break; }
            if (api.status === 404) { state.available[m.id] = false; break; }
            await sleep(2000);
            continue;
          }
          const res = m.kind === 'image'
            ? await fetch(`https://lh3.googleusercontent.com/d/${m.id}=w64`)
            : await fetch(`https://drive.google.com/file/d/${m.id}/view`, { redirect: 'manual' });
          if (res.status === 200) { state.available[m.id] = true; break; }
          // a redirect to the sign-in page means "not shared"; one to google.com/sorry is only throttling
          const toLogin = res.status >= 300 && res.status < 400 && /accounts\.google\.com|ServiceLogin/.test(res.headers.get('location') || '');
          if (/google\.com\/sorry/.test(res.headers.get('location') || '')) { await sleep(10000); continue; }
          if (res.status === 404 || res.status === 403 || (m.kind !== 'image' && toLogin)) {
            if (attempt === 2) state.available[m.id] = false; // confirmed three times
          }
        } catch { /* network */ }
        await sleep(1500 * (attempt + 1));
      }
    }
  }));
  saveState(state);
  const unavailable = [];
  for (const c of collections.values()) {
    c.media = c.media.filter((m) => (state.available[m.id] === false ? (unavailable.push(`${c.name}: ${m.name}`), false) : true));
    c.media.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'image' ? -1 : b.kind === 'image' ? 1 : a.kind === 'video' ? -1 : 1) || a.name.localeCompare(b.name, 'en', { numeric: true }));
  }
  // attach customer E-catalogues (published under a rule with role "catalogues") to their collection
  const cat = [...collections.values()].find((c) => c.slug === 'e-catalogues');
  for (const c of collections.values()) {
    c.catalogues = [];
    if (!cat || !c.pdfKeyword || c === cat) continue;
    const kw = new RegExp(c.pdfKeyword, 'i');
    c.catalogues = cat.media.filter((m) => m.kind === 'pdf' && kw.test(m.name)).map((m) => ({ id: m.id, name: m.name }));
  }
  for (const c of collections.values()) delete c.pdfKeyword;

  const manifest = {
    generatedAt: new Date().toISOString(),
    mode: state.mode,
    note: 'Approved catalogue media only. Files are served by Google Drive (link-shared); this list is the allowlist.',
    collections: [...collections.values()].sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name)),
  };
  fs.mkdirSync(path.dirname(MANIFEST_FILE), { recursive: true });
  fs.writeFileSync(MANIFEST_FILE, JSON.stringify(manifest));

  // ---- change detection vs previous complete crawl
  const prevFiles = state.previousFiles || {};
  const added = files.filter((f) => !prevFiles[f.id]);
  const changed = files.filter((f) => prevFiles[f.id] && (prevFiles[f.id].modified !== f.modified || prevFiles[f.id].md5 !== f.md5));
  const missing = Object.values(prevFiles).filter((f) => !state.files[f.id]);

  const byKind = files.reduce((a, f) => ((a[f.kind] = (a[f.kind] || 0) + 1), a), {});
  const totalSize = files.reduce((a, f) => a + (f.size || 0), 0);
  const published = manifest.collections.reduce((a, c) => a + c.media.length, 0);
  const lines = [
    `# Drive sync report`,
    ``,
    `Generated ${manifest.generatedAt} — mode: **${state.mode}**${state.mode === 'public' ? ' (sizes / checksums need API mode)' : ''}`,
    ``,
    `| | |`,
    `|---|---|`,
    `| Folders crawled | ${Object.keys(state.folders).length} |`,
    `| Files found | ${files.length} |`,
    `| Images / videos / PDFs / other | ${byKind.image || 0} / ${byKind.video || 0} / ${byKind.pdf || 0} / ${byKind.other || 0} |`,
    totalSize ? `| Total size | ${(totalSize / 1024 ** 3).toFixed(2)} GB |` : `| Total size | n/a in public mode |`,
    `| Published (approved) media | ${published} in ${manifest.collections.length} collections |`,
    `| Duplicate groups | ${duplicates.length} |`,
    ``,
    `## Changes since last complete sync`,
    `- New files: ${added.length}`,
    `- Modified files: ${changed.length}`,
    `- **Missing since last sync (review — nothing was removed from the website): ${missing.length}**`,
    ...missing.slice(0, 200).map((f) => `  - ${f.path.join(' / ')} / ${f.name} (\`${f.id}\`)`),
    ``,
    `## Excluded by rule (dealer/price media, stands, boxes, internal graphics): ${excluded.length} files`,
    '',
    ...excluded.slice(0, 400).map((f) => `- ${f.path.join(' / ')} / ${f.name}`),
    '',
    `## Mapped but not publicly viewable on Drive (skipped): ${unavailable.length}`,
    '',
    ...unavailable.map((u) => `- ${u}`),
    '',
    `## Folders not yet mapped to a website collection (not published)`,
    ...[...unmapped.entries()].sort().map(([k, n]) => `- ${k} — ${n} files`),
    ``,
    `## Published collections`,
    ...manifest.collections.map((c) => `- **${c.name}** (${c.category}) — ${c.media.length} files from \`${c.source}\``),
    ``,
    `## Skipped non-media files`,
    ...Object.entries(skippedKinds).map(([k, n]) => `- .${k}: ${n}`),
    ``,
    `## Duplicates (first copy kept)`,
    ...duplicates.slice(0, 100).map((g) => `- ${g[0].name}: ${g.map((f) => f.path.join('/')).join(' | ')}`),
  ];
  fs.writeFileSync(path.join(REPORT_DIR, 'drive-sync-report.md'), lines.join('\n'));

  // full inventory CSV for review in a spreadsheet
  const csv = [
    'root,folder_path,file_name,drive_file_id,kind,mime_type,size_bytes,md5,modified,guessed_code,mapped_collection',
    ...files.map((f) => {
      const r = ruleFor(f, rules);
      return [f.root, f.path.join(' / '), f.name, f.id, f.kind, f.mimeType || '', f.size ?? '', f.md5 || '', f.modified || '', guessCode(f.name) || '', r?.slug || '']
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',');
    }),
  ];
  fs.writeFileSync(path.join(REPORT_DIR, 'drive-inventory.csv'), '﻿' + csv.join('\n'));

  console.log(`Manifest: ${published} media in ${manifest.collections.length} collections -> src/data/media-manifest.json`);
  console.log(`Report:   scripts/reports/drive-sync-report.md  (+ drive-inventory.csv)`);
  console.log(`Totals:   ${files.length} files in ${Object.keys(state.folders).length} folders`);
}

// ---------------------------------------------------------------- main
const state = args.has('--manifest') ? loadState() : await crawl();
if (!state) {
  console.error('No cached inventory. Run without --manifest first.');
  process.exit(1);
}
await buildManifest(state);
