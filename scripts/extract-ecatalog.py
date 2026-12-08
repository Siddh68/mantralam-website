"""Dev tool: pull VERIFIED facts (codes, sizes, wording) out of manufacturer E-catalogue PDFs.

Usage: python scripts/extract-ecatalog.py <dir-with-<driveId>.pdf> <pdfs.tsv: id\tpath\tname>
Writes scripts/reports/ecatalog-facts.json. Nothing here is guessed: every code and size
is a literal string found in the PDF text layer. Image-only PDFs yield nothing and are
reported as such (their contents need a human read).
"""
import json, os, re, sys
import pymupdf

src, tsv = sys.argv[1], sys.argv[2]
meta = {l.split('\t')[0]: l.rstrip('\n').split('\t') for l in open(tsv, encoding='utf-8')}
CODE = re.compile(r'\bMN\s*[-–]?\s*(\d{3,6}[A-Z]?)\b', re.I)
SIZE = re.compile(r'\b\d{2,4}\s*mm\s*[xX×]\s*\d{2,4}\s*mm(?:\s*[xX×]\s*\d{1,2}(?:\.\d)?\s*mm)?|\b\d{1,2}(?:\.\d)?\s*(?:ft|feet)\s*[xX×]\s*\d{1,2}(?:\.\d)?\s*(?:ft|feet|inch|in)\b|\b\d(?:\.\d{1,2})?\s*mm\b', re.I)
PRICE = re.compile(r'₹|\bRs\.?\s*\d|\bMRP\b|\bprice\b|/-|\bdealer\b|\bredeem', re.I)
out = []
for f in sorted(os.listdir(src)):
    fid = f[:-4]
    if fid not in meta:
        continue
    doc = pymupdf.open(os.path.join(src, f))
    text = '\n'.join(p.get_text() for p in doc)
    flat = re.sub(r'\s+', ' ', text)
    codes = sorted({'MN-' + m.group(1).upper() for m in CODE.finditer(text)}, key=lambda c: (len(c), c))
    sizes = sorted({re.sub(r'\s+', ' ', m.group(0)).strip() for m in SIZE.finditer(text)})
    out.append({
        'id': fid, 'folder': meta[fid][1], 'name': meta[fid][2], 'pages': len(doc),
        'textLayer': len(flat) > 200, 'priceWords': sorted({m.group(0) for m in PRICE.finditer(text)}),
        'codes': codes, 'sizes': sizes[:20], 'excerpt': flat[:600],
    })
os.makedirs('scripts/reports', exist_ok=True)
json.dump(out, open('scripts/reports/ecatalog-facts.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(f"{len(out)} PDFs, {sum(1 for o in out if o['textLayer'])} with a text layer, {sum(len(o['codes']) for o in out)} codes")
