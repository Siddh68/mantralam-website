// Links existing website products to higher-quality photos in the company Drive.
//
//   node scripts/match-product-media.mjs
//
// Reads the Drive inventory (scripts/.cache/drive-inventory.json, built by drive-sync.mjs)
// and src/data/catalogue.json, writes src/data/product-media.json:
//   { "<productId>": { "match": "...", "media": [{ "id", "name" }] } }
// and a review list in scripts/reports/product-media-report.md.
//
// Only EXACT matches are accepted, never "close enough":
//  - MN codes: the file name contains the same MN number (e.g. "MN 64", "MN-64", "MN_64")
//    inside a folder for the same product family;
//  - Rattanex rolls: the file name is the exact colour name ("Star Natural Dark 2.jpeg").
// Price-bearing dealer media (catalog / box / stand / handy / offer) is never used.
import fs from 'node:fs';
import path from 'node:path';

import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const inv = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/.cache/drive-inventory.json'), 'utf8'));
const products = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/catalogue.json'), 'utf8'));
const files = Object.values(inv.files).filter((f) => f.kind === 'image');
const BLOCK = /catal|box|stand|handy|offer|price|scheme|cart/i;

// product family → Drive folder (by name)
const FAMILY = [
  { test: (p) => /^RTX-/i.test(p.design_code), folder: /rattanex/i, kind: 'name' },
  { test: (p) => /charcoal/i.test(p.parent_listing_name || '') && /^MN-\d+$/i.test(p.design_code), folder: /carbon .*charcoal/i, kind: 'code' },
];

const stem = (n) => n.replace(/\.[a-z0-9]+$/i, '').toLowerCase().replace(/\s+/g, ' ').trim();
const rank = (n) => (/roll/i.test(n) ? 2 : /\s\d$/.test(stem(n)) ? 1 : 0);

const out = {};
const report = ['# Product ↔ Drive photo matches', '', '| Product | Code | Match | Files |', '|---|---|---|---|'];
let matched = 0;
for (const p of products) {
  const fam = FAMILY.find((f) => f.test(p));
  if (!fam) continue;
  const pool = files.filter((f) => f.path.some((seg) => fam.folder.test(seg)) && !BLOCK.test(f.name));
  let hits = [];
  if (fam.kind === 'name') {
    const want = p.design_code.replace(/^RTX-/i, '').replace(/-/g, ' ').toLowerCase();
    hits = pool.filter((f) => {
      const s = stem(f.name).replace(/\b(roll|png)\b/g, '').replace(/\s\d+$/, '').replace(/\s+/g, ' ').trim();
      return s === want;
    });
  } else {
    const num = p.design_code.replace(/^MN-/i, '');
    const re = new RegExp(`(^|[^0-9])MN[\\s_-]*${num}(?![0-9])`, 'i');
    hits = pool.filter((f) => re.test(f.name) && !/\d+\s+\d+/.test(stem(f.name).replace(/^mn\s*/, '')));
  }
  hits.sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name, 'en', { numeric: true }));
  // drop byte-identical duplicates kept in two folders (same name)
  const seen = new Set();
  hits = hits.filter((f) => (seen.has(f.name.toLowerCase()) ? false : seen.add(f.name.toLowerCase())));
  // keep only files Google actually serves publicly (some are not link-shared / still processing)
  const ok = await Promise.all(hits.map((f) => fetch(`https://lh3.googleusercontent.com/d/${f.id}=w64`).then((r) => r.ok, () => false)));
  const unavailable = hits.filter((_, i) => !ok[i]).map((f) => f.name);
  hits = hits.filter((_, i) => ok[i]);
  if (unavailable.length) report.push(`| ↳ not publicly viewable, skipped | | | ${unavailable.join(', ')} |`);
  if (hits.length) {
    matched++;
    out[p.id] = { match: fam.kind, media: hits.slice(0, 8).map((f) => ({ id: f.id, name: f.name })) };
  }
  report.push(`| ${p.name} | ${p.design_code} | ${hits.length ? fam.kind : '—'} | ${hits.map((h) => h.name).join(', ') || 'no exact match in Drive'} |`);
}
fs.writeFileSync(path.join(ROOT, 'src/data/product-media.json'), JSON.stringify(out, null, 1));
fs.mkdirSync(path.join(ROOT, 'scripts/reports'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'scripts/reports/product-media-report.md'), report.join('\n') + '\n');
console.log(`${matched} products linked to Drive photos -> src/data/product-media.json`);
