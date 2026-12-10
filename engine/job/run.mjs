#!/usr/bin/env node
// Mantra Lam Drive engine: one run = scan Drive, catalogue what is new with AI cross-checks,
// rebuild the catalogue, check it, publish it to the live API.
//
//   node engine/job/run.mjs              normal run (GitHub Actions, or locally)
//   node engine/job/run.mjs --baseline   accept everything currently in Drive as already
//                                        reviewed (first run), no AI calls
//   node engine/job/run.mjs --dry-run    do everything except publishing
//
// Env: GOOGLE_API_KEY, LLM_BASE_URL, LLM_API_KEY, CATALOGUE_API (https://...workers.dev),
//      ENGINE_TOKEN, MAX_DESCRIBE (default 30), AI_PARALLEL (default 3), MAX_AI_FILES (default 40)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkImage, checkFolder, describe, digits } from './ai.mjs';
import { driveImageDataUrl } from './llm.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const STATE = path.join(ROOT, 'engine', 'state');
const CACHE = path.join(ROOT, 'scripts', '.cache');
const args = new Set(process.argv.slice(2));
const BASELINE = args.has('--baseline');
const DRY = args.has('--dry-run');
const MAX_DESCRIBE = Number(process.env.MAX_DESCRIBE || 30);
const MAX_AI_FILES = Number(process.env.MAX_AI_FILES || 40);
const API = (process.env.CATALOGUE_API || '').replace(/\/$/, '');
// public data repo that visitors read (raw.githubusercontent.com is fast on Indian networks,
// unlike *.workers.dev); the workflow pushes engine/out there after a successful publish
const DATA_PUBLIC = (process.env.CATALOGUE_DATA || '').replace(/\/$/, '');
const OUT = path.join(ROOT, 'engine', 'out');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

fs.mkdirSync(STATE, { recursive: true });
fs.mkdirSync(CACHE, { recursive: true });
const readJson = (p, d) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return d; } };
const writeJson = (p, v) => fs.writeFileSync(p, JSON.stringify(v, null, 1) + '\n');
const st = (n, d) => readJson(path.join(STATE, n), d);
const save = (n, v) => writeJson(path.join(STATE, n), v);
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
// network calls to the live API: retried, with a generous timeout (large JSON over slow links)
async function send(url, init) {
  let last;
  for (let i = 0; i < 5; i++) {
    try {
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(120000) });
      if (res.status < 500) return res;
      last = new Error(`${res.status} ${await res.text()}`);
    } catch (err) { last = err; }
    await new Promise((r) => setTimeout(r, 3000 * (i + 1)));
  }
  throw last;
}
const node = (script, ...a) => execFileSync(process.execPath, [path.join(ROOT, script), ...a], { cwd: ROOT, stdio: 'inherit' });

const seen = st('seen.json', {});                 // fileId -> fingerprint already handled
const aiFiles = st('ai-files.json', {});          // fileId -> AI decision
const folders = st('folders.json', {});           // folder path -> AI decision for new folders
const autoRules = st('auto-rules.json', []);      // collections created from AI-approved folders
const descriptions = st('descriptions.json', {}); // "collection|code" -> { text, facts, models }
const review = [];
const pendingNew = new Set();                     // new photos not yet AI-checked: hidden for now

// 1. Drive scan (keeps the crawl state in engine/state so it survives between CI runs)
const invState = path.join(STATE, 'drive-inventory.json');
if (fs.existsSync(invState)) fs.copyFileSync(invState, path.join(CACHE, 'drive-inventory.json'));
log('scanning Drive');
node('scripts/drive-sync.mjs');
const inv = readJson(path.join(CACHE, 'drive-inventory.json'));
const files = Object.values(inv.files);
const fp = (f) => `${f.md5 || ''}|${f.modifiedTime || f.modified || ''}|${f.name}`;

const rules = readJson(path.join(ROOT, 'scripts', 'drive-mapping.json'));
rules.collections = [...rules.collections, ...autoRules];
const globalExclude = new RegExp(rules.excludeNames, 'i');
const ruleFor = (f) => {
  let best = null;
  for (const r of rules.collections) {
    const p = r.path;
    if (p.length <= f.path.length && p.every((s, i) => s.trim().toLowerCase() === f.path[i].trim().toLowerCase()) && (!best || p.length > best.path.length)) best = r;
  }
  return best;
};

// 2. What is new or changed since the last run?
const fresh = files.filter((f) => f.kind !== 'other' && seen[f.id] !== fp(f));
log(`${files.length} files in Drive, ${fresh.length} new or changed`);
let pdfChanged = !fs.existsSync(path.join(STATE, 'catalogue-products.json'));

if (BASELINE) {
  for (const f of files) seen[f.id] = fp(f);
  log('baseline: current Drive accepted as reviewed');
} else {
  const catalogue = st('catalogue-products.json', []);
  const siteProducts = readJson(path.join(ROOT, 'src', 'data', 'catalogue.json'), []);
  const codesFor = (slug) => [...new Set([
    ...catalogue.filter((p) => p.collection === slug).map((p) => p.code),
    ...siteProducts.map((p) => p.design_code).filter(Boolean),
  ])];
  // new folders first: a folder with no rule is judged once from a few of its images
  const unmapped = new Map();
  for (const f of fresh) if (!ruleFor(f)) {
    const key = f.path.join(' / ');
    if (!unmapped.has(key)) unmapped.set(key, []);
    unmapped.get(key).push(f);
  }
  const categories = [...new Set(rules.collections.map((r) => r.category).filter(Boolean))];
  for (const [key, list] of unmapped) {
    if (folders[key]?.decided && folders[key].count === list.length) continue;
    const samples = list.filter((f) => f.kind === 'image' && !globalExclude.test(f.name));
    if (!samples.length) { folders[key] = { decided: true, count: list.length, publish: false, review: 'No product images' }; continue; }
    log(`AI: new folder ${key}`);
    try {
      const d = await checkFolder(list[0].path, samples, categories);
      folders[key] = { decided: true, count: list.length, ...d };
      if (d.publish) {
        const slug = `auto-${key.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`.slice(0, 60);
        const rule = { path: list[0].path, slug, name: d.name, category: d.category, brand: 'Mantra Lam', auto: true };
        autoRules.push(rule);
        rules.collections.push(rule);
        review.push({ kind: 'new-range', what: key, note: `Published automatically as "${d.name}" in ${d.category}` });
      } else review.push({ kind: 'new-folder', what: key, note: d.review });
    } catch (err) {
      review.push({ kind: 'error', what: key, note: String(err).slice(0, 200) });
    }
  }
  // then every new or changed photo in a published range: two AI models check each one
  const toCheck = [];
  for (const f of fresh) {
    const r = ruleFor(f);
    if (f.kind === 'pdf') { pdfChanged = true; seen[f.id] = fp(f); continue; }
    // videos follow the folder rules only (a thumbnail is not enough for the AI to judge)
    if (f.kind === 'video' || !r) { seen[f.id] = fp(f); continue; }
    // dealer / price media by name is never published, no AI call needed
    if (globalExclude.test(f.name)) { seen[f.id] = fp(f); continue; }
    toCheck.push({ f, r });
  }
  // the rest waits for the next run (gateway rate limits); a NEW photo stays hidden until checked
  for (const { f } of toCheck.slice(MAX_AI_FILES)) if (seen[f.id] === undefined) pendingNew.add(f.id);
  const batch = toCheck.slice(0, MAX_AI_FILES);
  let bi = 0;
  await Promise.all(Array.from({ length: Number(process.env.AI_PARALLEL || 3) }, async () => {
    while (bi < batch.length) {
      const { f, r } = batch[bi++];
      try {
        const codeFromName = (f.name.replace(/\.[a-z0-9]+$/i, '').match(/\b([A-Z]{1,5})?[\s-]?(\d{2,6})\b/i) || [])[2] || null;
        const d = await checkImage(f, { rangeName: r.name, candidates: codesFor(r.slug), codeFromName });
        aiFiles[f.id] = { ...d, name: f.name, at: new Date().toISOString() };
        if (d.review) review.push({ kind: d.publish ? 'note' : 'held', what: `${r.name} / ${f.name}`, note: d.review });
        seen[f.id] = fp(f);
        log(`AI: ${f.name} -> ${d.publish ? 'publish' : 'hold'}${d.code ? ` (${d.code})` : ''}`);
      } catch (err) {
        if (seen[f.id] === undefined) pendingNew.add(f.id);
        review.push({ kind: 'error', what: f.name, note: String(err).slice(0, 200) }); // retried next run
      }
    }
  }));
}

// 3. Rebuild the manifest with AI-approved folders and without AI-rejected files
save('auto-rules.json', autoRules);
const excludeIds = [...Object.values(aiFiles).filter((d) => !d.publish).map((d) => d.id), ...pendingNew];
process.env.ENGINE_EXTRA_RULES = path.join(STATE, 'auto-rules.json');
fs.writeFileSync(path.join(STATE, 'exclude-ids.json'), JSON.stringify(excludeIds));
process.env.ENGINE_EXCLUDE_IDS = path.join(STATE, 'exclude-ids.json');
node('scripts/drive-sync.mjs', '--manifest');
const manifest = readJson(path.join(ROOT, 'public', 'data', 'media-manifest.json'));
for (const c of manifest.collections) for (const m of c.media) {
  const d = aiFiles[m.id];
  if (d?.code && !m.code) m.code = d.code;
}

// 4. Catalogue designs from the PDFs (only re-extracted when a PDF changed)
let catalogue = st('catalogue-products.json', null);
if (pdfChanged || !catalogue) {
  log('PDFs changed: extracting catalogue designs');
  execFileSync(process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3'), [path.join(ROOT, 'engine', 'job', 'pdfs.py')], { cwd: ROOT, stdio: 'inherit' });
  const extracted = readJson(path.join(ROOT, 'public', 'data', 'catalogue-products.json'), []);
  // never drop a design automatically: one that vanished from the PDFs stays and is reported
  const key = (p) => `${p.collection}|${p.code}`;
  const now = new Set(extracted.map(key));
  const readPdfs = new Set(readJson(path.join(STATE, 'pdfs-read.json'), []));
  for (const p of catalogue || []) if (!now.has(key(p))) {
    extracted.push(p);
    if (!p.sources.some((s) => readPdfs.has(s.pdf))) continue; // its PDF could not be fetched this run
    review.push({ kind: 'missing', what: `${p.collectionName} ${p.code}`, note: 'No longer found in the catalogue PDFs — still shown; remove it by hand if discontinued' });
  }
  catalogue = extracted;
}

// the site's bundled fallback copy stays identical to the merged catalogue
writeJson(path.join(ROOT, 'public', 'data', 'catalogue-products.json'), catalogue);

// 5. Descriptions for designs that have none yet (a few per run, gateway-friendly)
let described = 0;
const todo = BASELINE ? [] : catalogue.filter((p) => {
  const facts = { Code: p.code, Range: p.collectionName, Category: p.category, Colour: p.colour || '', Finish: p.finish || '', Size: p.size || '' };
  return descriptions[`${p.collection}|${p.code}`]?.sig !== JSON.stringify(facts);
});
// a design without a usable picture or printed colour keeps the catalogue text (no AI call)
const hasPicture = (p) => p.image?.drive || (p.image?.crop && !p.image.excerpt);
const queue = todo.filter((p) => hasPicture(p) || p.colour).slice(0, MAX_DESCRIBE);
for (const p of todo) if (!hasPicture(p) && !p.colour) {
  descriptions[`${p.collection}|${p.code}`] = { sig: JSON.stringify({ Code: p.code, Range: p.collectionName, Category: p.category, Colour: '', Finish: p.finish || '', Size: p.size || '' }), text: null };
}
let qi = 0;
let streak = 0;
await Promise.all(Array.from({ length: Number(process.env.AI_PARALLEL || 2) }, async () => {
  while (qi < queue.length && streak < 4) { // 4 failures in a row: providers are out of quota, try next run
    const p = queue[qi++];
    const k = `${p.collection}|${p.code}`;
    const facts = { Code: p.code, Range: p.collectionName, Category: p.category, Colour: p.colour || '', Finish: p.finish || '', Size: p.size || '' };
    const sig = JSON.stringify(facts);
    try {
      let img = null;
      if (p.image?.drive) img = await driveImageDataUrl(p.image.drive, 768);
      else if (p.image?.crop && !p.image.excerpt) {
        const local = path.join(ROOT, 'public', p.image.crop);
        if (fs.existsSync(local)) img = `data:image/webp;base64,${fs.readFileSync(local).toString('base64')}`;
      }
      const d = await describe(facts, img);
      streak = 0;
      if (d?.skipped) { descriptions[k] = { sig, text: null }; continue; }
      described++;
      if (d) descriptions[k] = { sig, text: d.description, models: d.models };
      else {
        descriptions[k] = { sig, text: null, failed: true }; // not retried until its facts change
        review.push({ kind: 'description', what: `${p.collectionName} ${p.code}`, note: 'No description passed the fact checks; the plain catalogue text is shown' });
      }
    } catch (err) {
      streak++;
      log('describe error', k, String(err).slice(0, 200));
      review.push({ kind: 'error', what: `describe ${k}`, note: String(err).slice(0, 200) }); // retried next run
    }
  }
}));
log(`${described} descriptions attempted this run, ${Math.max(0, todo.length - queue.length)} waiting or without a picture`);
for (const p of catalogue) {
  const d = descriptions[`${p.collection}|${p.code}`];
  if (d?.text && d.sig === JSON.stringify({ Code: p.code, Range: p.collectionName, Category: p.category, Colour: p.colour || '', Finish: p.finish || '', Size: p.size || '' })) p.description = d.text;
}

// 6. Store products ↔ Drive photos
node('scripts/match-product-media.mjs');
const productMedia = readJson(path.join(ROOT, 'src', 'data', 'product-media.json'), {});

// 7. Crops that the published website does not ship are served by the live API
const shipped = new Set(st('site-crops.json', []));
const toUpload = [];
for (const p of catalogue) {
  const crop = p.image?.crop;
  if (!crop || /^https?:/.test(crop) || shipped.has(crop)) continue;
  const local = path.join(ROOT, 'public', crop);
  if (!fs.existsSync(local)) continue;
  toUpload.push({ p, crop, local });
}

// 8. Safety: refuse to publish a snapshot that suddenly shrinks
const prev = st('published-counts.json', null);
const counts = {
  collections: manifest.collections.length,
  media: manifest.collections.reduce((n, c) => n + c.media.length, 0),
  designs: catalogue.length,
  linkedProducts: Object.keys(productMedia).length,
};
const shrink = (a, b, pct) => prev && b < a * (1 - pct);
const problems = [];
if (shrink(prev?.collections, counts.collections, 0.1)) problems.push(`collections ${prev.collections} -> ${counts.collections}`);
if (shrink(prev?.media, counts.media, 0.08)) problems.push(`media ${prev.media} -> ${counts.media}`);
if (shrink(prev?.designs, counts.designs, 0.05)) problems.push(`designs ${prev.designs} -> ${counts.designs}`);
if (shrink(prev?.linkedProducts, counts.linkedProducts, 0.2)) problems.push(`linked products ${prev.linkedProducts} -> ${counts.linkedProducts}`);

// 9. Publish
try {
const watchFolders = Object.values(inv.folders || {}).map((f) => f.id);
if (problems.length) {
  review.push({ kind: 'blocked', what: 'publish', note: `Not published, the catalogue would shrink: ${problems.join('; ')}` });
  log('NOT PUBLISHED:', problems.join('; '));
} else if (!DRY && API && process.env.ENGINE_TOKEN) {
  const auth = { Authorization: `Bearer ${process.env.ENGINE_TOKEN}` };
  // swatch crops the published website does not ship go to the public data repo with the JSON
  for (const u of toUpload) {
    const dest = path.join(OUT, u.crop);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(u.local, dest);
    if (DATA_PUBLIC) u.p.image.crop = `${DATA_PUBLIC}/${u.crop}`;
  }
  const res = await send(`${API}/v1/engine/publish`, {
    method: 'POST',
    headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ docs: { 'media-manifest': manifest, 'catalogue-products': catalogue, 'product-media': productMedia }, folders: watchFolders, note: `${fresh.length} changed; ${described} described; ${review.length} for review` }),
  });
  if (!res.ok) throw new Error(`publish ${res.status} ${await res.text()}`);
  // the copy visitors read (public data repo, pushed by the workflow after this step succeeds)
  writeJson(path.join(OUT, 'media-manifest.json'), manifest);
  writeJson(path.join(OUT, 'catalogue-products.json'), catalogue);
  writeJson(path.join(OUT, 'product-media.json'), productMedia);
  save('published-counts.json', counts);
  log('published', JSON.stringify(counts));
} else log('dry run / no API configured: not published', JSON.stringify(counts));
} finally {
  saveAll();
}

// 10. Keep state for the next run (also when a later step fails)
function saveAll() {
  fs.copyFileSync(path.join(CACHE, 'drive-inventory.json'), invState);
  for (const [n, v] of Object.entries({ 'seen.json': seen, 'ai-files.json': aiFiles, 'folders.json': folders, 'descriptions.json': descriptions, 'catalogue-products.json': catalogue })) save(n, v);
  const reviewFile = path.join(STATE, 'review.md');
  const old = fs.existsSync(reviewFile) ? fs.readFileSync(reviewFile, 'utf8') : '# Items for review\n';
  if (review.length) fs.writeFileSync(reviewFile, old + `\n## ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC\n` + review.map((r) => `- **${r.kind}** ${r.what}: ${r.note}`).join('\n') + '\n');
}

log(`done: ${review.length} item(s) noted for review`);
if (problems.length) process.exitCode = 2;
