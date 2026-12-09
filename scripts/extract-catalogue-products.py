"""Extract individual products from manufacturer e-catalogue PDFs.

Usage:
  python scripts/extract-catalogue-products.py <pdf-dir> [<ocr.tsv>]

<pdf-dir> holds the e-catalogue PDFs named <driveId>.pdf (download them with
`node scripts/fetch-catalogues.mjs`). Reads public/data/media-manifest.json to know
which PDF belongs to which collection, and the Drive inventory to prefer a Drive photo
over a page crop when a file with the same code exists.

Writes:
  public/data/catalogue-products.json      one record per product found
  public/catalogue/<slug>/<code>.webp   swatch cropped from the catalogue page (only when
                                        no Drive photo with that code exists)
  scripts/reports/catalogue-products-report.md

Rules (nothing is invented):
  - a product exists only where a code is PRINTED in the PDF text layer
    ("MN 9541", "MN - 84057", "50102 Matte", "AS-728" ...);
  - name/colour, finish and size are taken only from text printed next to that code;
  - image-only PDFs (scans/exports without text) yield no products and are listed in the
    report so a person can key them in.
"""
import json, os, re, sys
from pathlib import Path
import pymupdf

ROOT = Path(__file__).resolve().parent.parent
PDF_DIR = Path(sys.argv[1])
OCR_TSV = Path(sys.argv[2]) if len(sys.argv) > 2 else None  # from scripts/ocr-windows.ps1 (image-only PDFs)
manifest = json.loads((ROOT / 'public/data/media-manifest.json').read_text(encoding='utf-8'))
inv = json.loads((ROOT / 'scripts/.cache/drive-inventory.json').read_text(encoding='utf-8'))
OUT_IMG = ROOT / 'public/catalogue'

# PDF -> collection. E-catalogues are linked by the mapping's pdfKeyword; PDFs that live
# inside a collection folder belong to that collection.
pdf_to_col = {}
for c in manifest['collections']:
    for p in c.get('catalogues', []):
        pdf_to_col.setdefault(p['id'], c['slug'])
    for m in c['media']:
        if m['kind'] == 'pdf' and c['category'] != 'Catalogues':
            pdf_to_col.setdefault(m['id'], c['slug'])
# Mantra Lam 2024-25 customer catalogues (folder 1), mapped by title
FOLDER1 = [
    (r'ALABASTER RESIN PANELS 2', 'alabaster-2mm'),
    (r'ALABASTER RESIN PANELS 5', 'acrylic-resin-alabaster'),
    (r'FLEXBLE LOUVERS', 'flex'),
    (r'RATTAN CANE', 'rattanex'),
    (r'PU TILES|STONE CREST', 'stone-crest'),
    (r'RIPPLE', 'artwall'),
    (r'ACROSHEEN', 'acrosheen'),
    (r'ACRYSTA', 'acrysta'),
    (r'INDYGO', 'indygo'),
    (r'VINTAGE', 'vintage-louvers'),
    (r'ATRANGI|IMPALA|INSTALAM|FABRIC|LAMINATE', 'mantralam-laminates'),
]
for f in inv['files'].values():
    if f['kind'] == 'pdf' and f['id'] not in pdf_to_col:
        for pat, slug in FOLDER1:
            if re.search(pat, f['name'], re.I):
                pdf_to_col[f['id']] = slug
                break
col_by_slug = {c['slug']: c for c in manifest['collections']}

CODE = re.compile(r'^\s*(?:(MN|AS|AL|IN|ML)\s*[-–]?\s*(\d{2,6}[A-Z]?)|(\d{4,6}))\b(.*)$', re.I)
SIZE = re.compile(r'(\d{3,4}\s*(?:mm)?\s*[xX×]\s*\d{2,4}\s*mm(?:\s*[xX×]\s*\d{1,2}(?:\.\d)?\s*mm)?|\d{1,2}(?:\.\d)?\s*(?:ft|feet|\')\s*[xX×]\s*\d{1,2}(?:\.\d)?\s*(?:ft|feet|inch|in|\'|")?|\b\d(?:\.\d{1,2})?\s*mm\b)', re.I)
FINISH = re.compile(r'\b(matte?|matt|gloss(?:y)?|super ?gloss|suede|textured?|metallic|satin|high ?gloss)\b', re.I)
NOISE = re.compile(r'size|thick|index|disclaimer|mystic|panels? & planks|new arrival|www\.|@|\bsku\b|edition|catalog', re.I)

# Drive photos named with a code, per collection folder (preferred over page crops)
drive_by_code = {}
available = inv.get('available', {})
for f in inv['files'].values():
    if f['kind'] != 'image' or available.get(f['id']) is False:
        continue
    stem = re.sub(r'\.[a-z0-9]+$', '', f['name'], flags=re.I).strip()
    m = re.fullmatch(r'(?:MN\s*[-_–]?\s*)?(\d{2,6})\s*[-_.]?\s*(?:\(\d\))?', stem, re.I)
    if m:
        drive_by_code.setdefault((f['path'][-1].strip().lower(), m.group(1)), f['id'])


def lines_of(page):
    out = []
    for b in page.get_text('dict')['blocks']:
        for l in b.get('lines', []):
            t = ' '.join(s['text'] for s in l['spans']).strip()
            if t:
                out.append((pymupdf.Rect(l['bbox']), re.sub(r'\s+', ' ', t)))
    return out


def best_image(page, rect, images):
    """Swatch for a code label: the nearest product-sized image above it (or beside it)."""
    pw, ph = page.rect.width, page.rect.height
    best, score = None, 1e9
    for r in images:
        a = r.width * r.height
        if a > 0.55 * pw * ph or r.width < 40 or r.height < 40:
            continue  # page backgrounds and icons
        overlap = min(r.x1, rect.x1 + 120) - max(r.x0, rect.x0 - 20)
        if overlap > 0 and r.y1 <= rect.y0 + 12:
            d = rect.y0 - r.y1  # image directly above the label
        elif overlap > 0 and r.y0 >= rect.y1 - 4:
            d = (r.y0 - rect.y1) + 30  # below: slightly less likely
        elif abs((r.y0 + r.y1) / 2 - (rect.y0 + rect.y1) / 2) < r.height / 2 + 20:
            d = min(abs(r.x0 - rect.x1), abs(rect.x0 - r.x1)) + 40  # beside
        else:
            continue
        if 0 <= d < score and d < 180:
            best, score = r, d
    return best


# OCR lines for image-only PDFs: "<pdfId>__<page>.png `t x `t y `t w `t h `t text" in pixels of a
# render whose long side is 1600 px (see the render step in the README of this script)
ocr = {}
if OCR_TSV and OCR_TSV.exists():
    for raw in OCR_TSV.read_text(encoding='utf-8-sig').splitlines():
        parts = raw.split('`t')
        if len(parts) != 6 or parts[1] == 'ERR':
            continue
        name, x, y, w, h, text = parts
        pid, pg = name[:-4].rsplit('__', 1)
        ocr.setdefault((pid, int(pg)), []).append((float(x), float(y), float(w), float(h), text.strip()))


def ocr_lines(pid, pno, page):
    rows = ocr.get((pid, pno + 1), [])
    z = 1600 / max(page.rect.width, page.rect.height)
    return [(pymupdf.Rect(x / z, y / z, (x + w) / z, (y + h) / z), re.sub(r'\s+', ' ', t)) for x, y, w, h, t in rows]


def layout_crop(page, rect, labels):
    """Image-only pages: the swatch is the block directly above its printed code."""
    pw, ph = page.rect.width, page.rect.height
    cx = (rect.x0 + rect.x1) / 2
    cols = sorted({round(((r.x0 + r.x1) / 2) / (pw / 12)) for r in labels})
    colw = pw * 0.88 / max(1, len(cols))
    cy = (rect.y0 + rect.y1) / 2
    gaps = [abs((r.x0 + r.x1) / 2 - cx) for r in labels if r is not rect and abs((r.y0 + r.y1) / 2 - cy) < 25]
    if gaps:
        colw = min(colw, min(gaps) * 0.92)  # stop at the neighbouring swatch in the same row
    above = [r.y1 for r in labels if r is not rect and abs((r.x0 + r.x1) / 2 - cx) < colw / 2 and r.y1 < rect.y0 - 10]
    top = max(above) + 6 if above else max(rect.y0 - ph * 0.42, ph * 0.06)
    box = pymupdf.Rect(cx - colw / 2, top, cx + colw / 2, rect.y0 - 3) & page.rect
    return box if box.width > 40 and box.height > 30 else None


products, empty, stats = {}, [], {}
for pdf in sorted(PDF_DIR.glob('*.pdf')):
    pid = pdf.stem
    slug = pdf_to_col.get(pid)
    meta = inv['files'].get(pid)
    if not slug or not meta:
        continue
    doc = pymupdf.open(pdf)
    found = 0
    for pno, page in enumerate(doc):
        lines = lines_of(page)
        via_ocr = False
        if sum(len(t) for _, t in lines) < 20 and ocr:
            lines, via_ocr = ocr_lines(pid, pno, page), True
        images = [pymupdf.Rect(i['bbox']) & page.rect for i in page.get_image_info()]
        labels = [r for r, t in lines if CODE.match(t)]
        page_size = next((SIZE.search(t).group(0) for _, t in lines if re.search(r'size', t, re.I) and SIZE.search(t)), None)
        for i, (rect, text) in enumerate(lines):
            m = CODE.match(text)
            if not m:
                continue
            rest = (m.group(4) or '').strip(' -–:|')
            if m.group(3) and (len(rest.split()) > 3 or SIZE.match(text)):
                continue  # a bare number inside a sentence or a dimension, not a code
            num = m.group(2) or m.group(3)
            if via_ocr and not num.isdigit():
                continue  # OCR misread ("912B"); never guess the missing digit
            prefix = (m.group(1) or '').upper()
            code = f'{prefix}-{num}' if prefix else num
            # printed details: same line remainder + up to 3 lines directly below in the same column
            below = sorted(((r2, t) for r2, t in lines if r2 != rect and abs(r2.x0 - rect.x0) < 30 and -2 <= r2.y0 - rect.y1 < 48), key=lambda x: x[0].y0)
            # stop at the next code in the same column
            near = [rest]
            for r2, t in below[:4]:
                if CODE.match(t) and not SIZE.match(t):
                    break
                near.append(t)
            size = next((SIZE.search(t).group(0) for t in near if SIZE.search(t)), None)
            finish = next((FINISH.search(t).group(0).title() for t in near if FINISH.search(t)), None)
            colour = next((t for t in near if t and not SIZE.search(t) and not CODE.match(t) and not NOISE.search(t)
                           and re.fullmatch(r"[A-Za-z][A-Za-z '&/-]{2,32}", t) and not FINISH.fullmatch(t)), None)
            key = (slug, code)
            rec = products.get(key) or {'code': code, 'collection': slug, 'sources': []}
            rec['sources'].append({'pdf': pid, 'page': pno + 1, 'via': 'ocr' if via_ocr else 'text'})
            if not size and page_size:
                size = page_size
            if colour and not rec.get('colour'):
                rec['colour'] = colour.strip().title()
            if finish and not rec.get('finish'):
                rec['finish'] = finish
            if size and not rec.get('size'):
                rec['size'] = re.sub(r'\s+', ' ', size)
            if not rec.get('image'):
                folder = next((s for s in (col_by_slug.get(slug, {}).get('source') or '').split(' / ')[-1:]), '').strip().lower()
                drive_id = drive_by_code.get((folder, num))
                if drive_id:
                    rec['image'] = {'drive': drive_id}
                else:
                    sw = layout_crop(page, rect, labels) if via_ocr else best_image(page, rect, images)
                    if sw:
                        out = OUT_IMG / slug / f"{code.lower()}.webp"
                        out.parent.mkdir(parents=True, exist_ok=True)
                        zoom = min(4, 420 / max(1, sw.width))
                        pix = page.get_pixmap(clip=sw, matrix=pymupdf.Matrix(zoom, zoom))
                        from PIL import Image
                        img = Image.frombytes('RGB', (pix.width, pix.height), pix.samples) if pix.n < 4 else Image.frombytes('RGBA', (pix.width, pix.height), pix.samples).convert('RGB')
                        img.save(out, 'WEBP', quality=66, method=6)
                        rec['image'] = {'crop': f'catalogue/{slug}/{out.name}'}
            products[key] = rec
            found += 1
    stats[meta['name']] = (slug, found)
    if not found:
        empty.append((meta['name'], slug, len(doc)))

from collections import Counter
rejected = []
for key, p in list(products.items()):
    if all(src['via'] == 'ocr' for src in p['sources']):
        same = [q['code'] for k, q in products.items() if k[0] == p['collection']]
        modal = Counter(len(re.sub(r'\D', '', c)) for c in same).most_common(1)[0][0]
        if len(re.sub(r'\D', '', p['code'])) != modal:
            rejected.append(p)
            del products[key]
            continue
        p['verify'] = 'Code read by OCR from an image-only catalogue page'
        if p.get('image', {}).get('crop'):
            p['image']['excerpt'] = True  # cropped by page layout, may include a neighbouring swatch
items = sorted(products.values(), key=lambda p: (p['collection'], len(p['code']), p['code']))
for p in items:
    c = col_by_slug.get(p['collection'])
    p['collectionName'] = c['name'] if c else p['collection']
    p['category'] = c['category'] if c else ('Laminates' if 'laminate' in p['collection'] else 'Louvers' if 'louver' in p['collection'] else 'Acrylic & gloss sheets')
(ROOT / 'public/data/catalogue-products.json').write_text(json.dumps(items, ensure_ascii=False, indent=0), encoding='utf-8')

rep = ['# Products extracted from e-catalogues', '', f'{len(items)} products from {sum(1 for v in stats.values() if v[1])} PDFs.', '',
       '| PDF | Collection | Codes found |', '|---|---|---|']
rep += [f'| {n} | {s} | {k} |' for n, (s, k) in sorted(stats.items(), key=lambda x: x[1][0])]
rep += ['', f'## OCR codes rejected (length does not fit the collection): {len(rejected)}', ''] + [f"- {p['collection']} {p['code']}" for p in rejected]
rep += ['', '## PDFs with no text layer and no OCR result (products must be keyed in by a person)', '']
rep += [f'- {n} ({s}, {pg} pages)' for n, s, pg in empty]
rep += ['', '| Collection | Code | Colour | Finish | Size | Image |', '|---|---|---|---|---|---|']
rep += [f"| {p['collection']} | {p['code']} | {p.get('colour','')} | {p.get('finish','')} | {p.get('size','')} | {'drive' if 'drive' in p.get('image',{}) else 'crop' if p.get('image') else '—'} |" for p in items]
(ROOT / 'scripts/reports/catalogue-products-report.md').write_text('\n'.join(rep) + '\n', encoding='utf-8')
print(f'{len(items)} products; {sum(1 for p in items if p.get("image"))} with images; {len(empty)} image-only PDFs')
