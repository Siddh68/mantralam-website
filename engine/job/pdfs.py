"""Download the catalogue PDFs, OCR image-only pages of NEW or CHANGED PDFs with Tesseract,
then run scripts/extract-catalogue-products.py over all of them.

OCR results are kept per PDF fingerprint in engine/state, so a PDF is read once; the
earlier Windows OCR readings (seed files) stay exactly as they were.
Env: GOOGLE_API_KEY. Needs: tesseract (apt install tesseract-ocr), pymupdf, pillow.
"""
import json, os, re, subprocess, sys, urllib.request
from pathlib import Path
import pymupdf

ROOT = Path(__file__).resolve().parents[2]
STATE = ROOT / 'engine' / 'state'
PDF_DIR = ROOT / 'engine' / '.pdfcache'
PAGES = ROOT / 'engine' / '.ocrpages'
PDF_DIR.mkdir(parents=True, exist_ok=True)
PAGES.mkdir(parents=True, exist_ok=True)
KEY = os.environ.get('GOOGLE_API_KEY', '')

inv = json.loads((ROOT / 'scripts/.cache/drive-inventory.json').read_text(encoding='utf-8'))
rules = json.loads((ROOT / 'scripts/drive-mapping.json').read_text(encoding='utf-8'))
DEALER = re.compile(rules['excludeNames'], re.I)
CODE = re.compile(r'^\s*(?:(MN|AS|AL|IN|ML|FB|MB)\s*[-–]?\s*(\d{2,6}[A-Z]?)|(\d{4,6}))\b', re.I)

index_file = STATE / 'ocr-index.json'
index = json.loads(index_file.read_text()) if index_file.exists() else {}
seed = [(STATE / 'ocr-1600.tsv', 1600), (STATE / 'ocr-2400.tsv', 2400)]
seeded = set()
for tsv, _ in seed:
    if tsv.exists():
        for line in tsv.read_text(encoding='utf-8-sig').splitlines():
            seeded.add(line.split('__', 1)[0])

pdfs = [f for f in inv['files'].values() if f['kind'] == 'pdf' and not DEALER.search(f['name'])]
fingerprint = lambda f: f"{f.get('md5') or ''}|{f.get('modified') or ''}"
for f in pdfs:
    dest = PDF_DIR / f"{f['id']}.pdf"
    marker = PDF_DIR / f"{f['id']}.fp"
    if dest.exists() and marker.exists() and marker.read_text() == fingerprint(f):
        continue
    url = f"https://www.googleapis.com/drive/v3/files/{f['id']}?alt=media&key={KEY}"
    try:
        with urllib.request.urlopen(url, timeout=300) as r, open(dest, 'wb') as out:
            out.write(r.read())
        marker.write_text(fingerprint(f))
        print('downloaded', f['name'])
    except Exception as e:  # not link-shared / too large: reported, never fatal
        print('  ! could not download', f['name'], e)

tess_tsv = STATE / 'ocr-tesseract.tsv'
lines = tess_tsv.read_text(encoding='utf-8').splitlines() if tess_tsv.exists() else []
for f in pdfs:
    pid = f['id']
    pdf = PDF_DIR / f'{pid}.pdf'
    if not pdf.exists() or pid in seeded or index.get(pid) == fingerprint(f):
        continue
    lines = [l for l in lines if not l.startswith(pid + '__')]  # a changed PDF is read again
    doc = pymupdf.open(pdf)
    for pno, page in enumerate(doc):
        text = page.get_text('text')
        if len(text.strip()) >= 20 and any(CODE.match(t) for t in text.splitlines()):
            continue  # the text layer already has the codes
        z = 1600 / max(page.rect.width, page.rect.height)
        png = PAGES / f'{pid}__{pno + 1:03d}.png'
        page.get_pixmap(matrix=pymupdf.Matrix(z, z)).save(png)
        out = subprocess.run(['tesseract', str(png), '-', '--psm', '11', 'tsv'], capture_output=True, text=True).stdout
        rows = {}
        for r in out.splitlines()[1:]:
            c = r.split('\t')
            if len(c) < 12 or not c[11].strip():
                continue
            k = (c[2], c[3], c[4])  # block, paragraph, line
            x, y, w, h = map(int, c[6:10])
            if k in rows:
                X, Y, W, H, T = rows[k]
                rows[k] = (min(X, x), min(Y, y), max(X + W, x + w) - min(X, x), max(Y + H, y + h) - min(Y, y), T + ' ' + c[11])
            else:
                rows[k] = (x, y, w, h, c[11])
        for x, y, w, h, t in rows.values():
            lines.append('`t'.join([png.name, str(x), str(y), str(w), str(h), t.strip()]))
        png.unlink()
    index[pid] = fingerprint(f)
    print('ocr', f['name'])
tess_tsv.write_text('\n'.join(lines) + ('\n' if lines else ''), encoding='utf-8')
index_file.write_text(json.dumps(index, indent=1))

(STATE / 'pdfs-read.json').write_text(json.dumps(sorted(p.stem for p in PDF_DIR.glob('*.pdf'))))

args = [sys.executable, str(ROOT / 'scripts/extract-catalogue-products.py'), str(PDF_DIR)]
for tsv, side in seed + [(tess_tsv, 1600)]:
    if tsv.exists():
        args.append(f'{tsv}:{side}')
subprocess.run(args, cwd=ROOT, check=True)
