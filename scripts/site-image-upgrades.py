"""Sharper photos for the website's own products.

Many of the 80 website products carry ~400 px photos. When the manufacturer's catalogue prints
the same design (same range, same code), the crop taken from the catalogue page is usually far
sharper. This writes src/data/site-image-upgrades.json: { productId: imagePath } for every product
whose catalogue picture is at least 1.4x wider than its current photo. Nothing is renamed or
re-described; only the picture changes, and the old photo stays in the gallery.

Usage: python scripts/site-image-upgrades.py
"""
import json, re
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
site = json.loads((ROOT / 'src/data/catalogue.json').read_text(encoding='utf-8'))
cat = json.loads((ROOT / 'public/data/catalogue-products.json').read_text(encoding='utf-8'))
digits = lambda s: re.sub(r'\D', '', s)


def mean_lab(path):
    im = Image.open(path).convert('RGB').resize((64, 64))
    from PIL import ImageCms
    lab = ImageCms.applyTransform(im, ImageCms.buildTransform(ImageCms.createProfile('sRGB'), ImageCms.createProfile('LAB'), 'RGB', 'LAB'))
    px = list(lab.getdata())
    L = sum(p[0] for p in px) / len(px) * 100 / 255
    a = sum((p[1] - 128 if p[1] < 128 else p[1] - 128) for p in px) / len(px)
    b = sum((p[2] - 128) for p in px) / len(px)
    return L, a, b


def delta_e(x, y):
    return sum((u - v) ** 2 for u, v in zip(x, y)) ** 0.5


def collection(p):  # same rules as siteCollection() in src/components/collections/Catalogue.tsx
    code = p['design_code'].upper()
    if re.match(r'^(ML|FB|MB)-', code) and 'mantra lam' in p['name'].lower(): return 'mantralam-laminates'
    if code.startswith('RTX'): return 'rattanex'
    if re.match(r'^IN-\d', code): return 'indygo'
    if re.match(r'^MN-\d', code) and 'charcoal' in p['parent_listing_name'].lower(): return 'carbon-charcoal'
    return None


# only clean crops (not page excerpts) of a code printed with the same prefix (ML-8128, not a bare 8128)
by_key = {(c['collection'], c['code'].split('-')[0], digits(c['code'])): c for c in cat
          if c.get('image', {}).get('crop') and not c['image'].get('excerpt') and '-' in c['code']}
out, report = {}, []
for p in site:
    slug = collection(p)
    c = by_key.get((slug, p['design_code'].split('-')[0].upper(), digits(p['design_code']))) if slug else None
    if not c:
        continue
    crop = ROOT / 'public' / c['image']['crop']
    local = ROOT / 'public' / p['primary_image'].lstrip('./')
    try:
        cw, lw = Image.open(crop).width, Image.open(local).width
    except OSError:
        continue
    # same design, so the colour must agree with the current photo (guards against a crop that
    # caught the neighbouring swatch on the catalogue page)
    de = delta_e(mean_lab(crop), mean_lab(local))
    if cw >= 1.4 * lw and de > 12:
        report.append(f"{p['design_code']}: skipped, colour differs from the current photo (dE {de:.0f})")
    elif cw >= 1.4 * lw:
        out[p['id']] = c['image']['crop']
        report.append(f"{p['design_code']}: {lw}px -> {cw}px ({c['image']['crop']})")
(ROOT / 'src/data/site-image-upgrades.json').write_text(json.dumps(out, indent=1), encoding='utf-8')
print(len(out), 'upgrades'); print('\n'.join(report))
