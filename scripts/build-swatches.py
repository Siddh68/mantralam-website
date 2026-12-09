"""Build public/data/swatches.json: one texture swatch per design, with colour features for the
room visualiser's recommendations.

  python scripts/build-swatches.py <drive-thumbnail-dir>

Sources (no new media is published; every image is already on the site or in the manifest):
  * website catalogue products (src/data/catalogue.json, local images)
  * catalogue designs (public/data/catalogue-products.json) with a PDF crop, or a Drive image that
    looks like a plain texture. Room renders and "catalogue excerpt" crops are skipped, because
    tiling them would put a sofa on the customer's cupboard.

Features are measured on the centre of the image (labels and borders sit at the edges):
  L, a, b  CIELAB mean      C, h  chroma / hue angle     grain  texture strength (L std-dev)
"""
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
THUMBS = Path(sys.argv[1]) if len(sys.argv) > 1 else None
CROP = 0.5  # keep the middle 50 % of each side

LAMINATE_CATS = {'Laminate Sheet', 'axilam laminated sheet', 'Acrylic Laminates', 'Sunmica Laminate',
                 'decorative laminated sheet', 'phenolic sheet'}
CANE_CATS = {'Webbing Roll'}
SKIP_CATS = {'Plywood Board'}
LAMINATE_COLLECTIONS = {'acrosheen', 'acrysta', 'acrylite', 'glazze', 'shyne', 'indygo', 'mantralam-laminates',
                        'glacilume', 'pristina', 'miracryl', 'axion', 'akaasa', 'zytra'}
CANE_COLLECTIONS = {'rattanex', 'exora'}


def srgb_to_lab(rgb):
    c = rgb / 255.0
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    m = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = c @ m.T / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def features(path):
    im = Image.open(path).convert('RGB')
    w, h = im.size
    box = (int(w * (1 - CROP) / 2), int(h * (1 - CROP) / 2), int(w * (1 + CROP) / 2), int(h * (1 + CROP) / 2))
    lab = srgb_to_lab(np.asarray(im.crop(box).resize((64, 64)), dtype=float))
    # "plain texture" test on a wider window: a room render has furniture, floor and ceiling, so
    # its 6 x 6 tile means drift strongly from row to row or column to column
    wide = srgb_to_lab(np.asarray(im.crop((int(w * .15), int(h * .15), int(w * .85), int(h * .85))).resize((60, 60)), dtype=float))
    t = wide.reshape(6, 10, 6, 10, 3).mean((1, 3))
    rows, cols = t[..., 0].mean(1), t[..., 0].mean(0)
    uniform = t[..., 0].std() < 7 and t[..., 1:].reshape(-1, 2).std(0).max() < 5 and np.ptp(rows) < 11 and np.ptp(cols) < 14
    L, a, b = lab.reshape(-1, 3).mean(0)
    return {
        'L': round(float(L), 1), 'a': round(float(a), 1), 'b': round(float(b), 1),
        'C': round(math.hypot(a, b), 1), 'h': round(math.degrees(math.atan2(b, a)) % 360),
        'grain': round(float(lab[..., 0].std()), 1),
    }, uniform


# checked by eye on the contact sheet: scenes, logos or artwork that pass the numeric test
REJECT = set(json.loads((ROOT / 'scripts/swatch-reject.json').read_text(encoding='utf-8'))) if (ROOT / 'scripts/swatch-reject.json').exists() else set()


out, skipped = [], {'room render / not a plain texture': 0, 'catalogue excerpt': 0, 'no image': 0}

UPGRADES = json.loads((ROOT / 'src/data/site-image-upgrades.json').read_text(encoding='utf-8'))
for p in json.loads((ROOT / 'src/data/catalogue.json').read_text(encoding='utf-8')):
    if p['category'] in SKIP_CATS:
        continue
    if p['id'] in UPGRADES:  # sharper catalogue photo (scripts/site-image-upgrades.py)
        p['primary_image'] = './' + UPGRADES[p['id']]
    img = ROOT / 'public' / p['primary_image'].lstrip('./')
    if not img.exists():
        skipped['no image'] += 1
        continue
    with Image.open(img) as im0:
        if max(im0.size) > 2.5 * min(im0.size):
            skipped['room render / not a plain texture'] += 1  # edge-band strip, too thin to tile
            continue
    f, uniform = features(img)
    if not uniform or p['id'] in REJECT:
        skipped['room render / not a plain texture'] += 1
        continue
    group = 'laminate' if p['category'] in LAMINATE_CATS else 'cane' if p['category'] in CANE_CATS else 'panel'
    out.append({'id': p['id'], 'code': p['design_code'], 'name': p['name'], 'group': group,
                'collection': None, 'category': p['category'], 'src': p['primary_image'], **f})

for p in json.loads((ROOT / 'public/data/catalogue-products.json').read_text(encoding='utf-8')):
    im = p.get('image') or {}
    if im.get('excerpt'):
        skipped['catalogue excerpt'] += 1
        continue
    if im.get('crop'):
        path, src = ROOT / 'public' / im['crop'], im['crop']
    elif im.get('drive') and THUMBS and (THUMBS / f"{im['drive']}.jpg").exists():
        path, src = THUMBS / f"{im['drive']}.jpg", f"drive:{im['drive']}"
    else:
        skipped['no image'] += 1
        continue
    f, uniform = features(path)
    if not uniform or f"CAT-{p['collection']}-{p['code']}".upper() in REJECT:
        skipped['room render / not a plain texture'] += 1
        continue
    group = 'laminate' if p['collection'] in LAMINATE_COLLECTIONS else 'cane' if p['collection'] in CANE_COLLECTIONS else 'panel'
    out.append({'id': f"CAT-{p['collection']}-{p['code']}".upper(), 'code': p['code'], 'name': p['collectionName'],
                'group': group, 'collection': p['collection'], 'category': p['category'], 'src': src, **f})

(ROOT / 'public/data/swatches.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
by = {}
for s in out:
    by[s['group']] = by.get(s['group'], 0) + 1
print(len(out), 'swatches', by, 'skipped', skipped)
