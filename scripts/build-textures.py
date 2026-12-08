"""
Builds the small set of real-product textures bundled with the site for the 3D
"Surface Study" hero and the Material Studio (public/textures/*.webp).

Every texture is a straight crop + resize of genuine product photography:
no recolouring, no AI generation, no sharpening. Sources are either the
existing catalogue images (public/images/products) or the original Drive files
(fetched once at build time, never at runtime from this script).

Run from the website folder:   python scripts/build-textures.py
"""
import io, json, os, sys, urllib.request
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'textures')
os.makedirs(OUT, exist_ok=True)

def drive(file_id):
    req = urllib.request.Request(f'https://lh3.googleusercontent.com/d/{file_id}=s0', headers={'User-Agent': 'Mozilla/5.0'})
    return Image.open(io.BytesIO(urllib.request.urlopen(req, timeout=60).read())).convert('RGB')

def local(rel):
    return Image.open(os.path.join(ROOT, 'public', rel)).convert('RGB')

def center_crop(im, frac):
    w, h = im.size
    cw, ch = int(w * frac), int(h * frac)
    return im.crop(((w - cw) // 2, (h - ch) // 2, (w + cw) // 2, (h + ch) // 2))

def save(im, name, size, q=82):
    im = im.resize(size, Image.LANCZOS)
    path = os.path.join(OUT, name)
    im.save(path, 'WEBP', quality=q, method=6)
    print(f'{name:28s} {size[0]}x{size[1]}  {os.path.getsize(path)//1024} KB')

SOURCES = {}

# 1. Louver fin face — Prive XL MN-9118 (Mystic) — Drive: Prive Premium louvers 9.5FT / MN_9118.jpg
im = drive('12-dJg-r_8jmR6MOssOURpSRSL66q7rpX')
save(im.crop((860, 780, 1060, 2340)), 'louver-prive-9118.webp', (128, 1024))
SOURCES['louver-prive-9118.webp'] = {'product': 'Prive XL premium louvers', 'code': 'MN-9118', 'brand': 'Mystic', 'drive_id': '12-dJg-r_8jmR6MOssOURpSRSL66q7rpX'}

# 2. Louver wall (flat reference for far LOD / posters) — Walluxe MN-9530
im = drive('10HCqKYC8lu1twVs7Z4Owkq9WyCnTvj7B')
save(im.crop((0, 650, 2000, 1550)), 'louver-walluxe-9530.webp', (1024, 461))
SOURCES['louver-walluxe-9530.webp'] = {'product': 'Walluxe 9.5 ft louvers', 'code': 'MN-9530', 'brand': 'Mystic', 'drive_id': '10HCqKYC8lu1twVs7Z4Owkq9WyCnTvj7B'}

# 3+4. Alabaster MN-413 — the manufacturer's own "without light" / "with light" pair
im = drive('1JJkrfQMnW3PAeruzycQBhhB0qgHBPq8Z')
save(im.crop((540, 2200, 2020, 5160)), 'alabaster-413-unlit.webp', (640, 1280))
save(im.crop((2460, 2180, 3940, 5140)), 'alabaster-413-lit.webp', (640, 1280))
SOURCES['alabaster-413-*.webp'] = {'product': '2 mm Alabaster (Luxxuronyx)', 'code': 'MN-413', 'brand': 'Mystic', 'drive_id': '1JJkrfQMnW3PAeruzycQBhhB0qgHBPq8Z'}

# 5. Laminate — Mantra Lam ML-8357 Roman Fabric Grey (catalogue image)
im = local('images/products/MDW-LAM-285213-02/' + [f for f in os.listdir(os.path.join(ROOT, 'public/images/products/MDW-LAM-285213-02')) if 'edge' not in f.lower()][0])
save(center_crop(im, 0.8), 'laminate-ml-8357.webp', (512, 512))
SOURCES['laminate-ml-8357.webp'] = {'product': 'Mantra Lam Roman Fabric Grey', 'code': 'ML-8357', 'brand': 'Mantra Lam', 'catalogue_id': 'MDW-LAM-285213-02'}

# 6. Laminate — Mantra Lam ML-8356 Roman Fabric Ivory
d = os.path.join(ROOT, 'public/images/products/MDW-LAM-285213-01')
im = local('images/products/MDW-LAM-285213-01/' + [f for f in os.listdir(d) if 'edge' not in f.lower()][0])
save(center_crop(im, 0.8), 'laminate-ml-8356.webp', (512, 512))
SOURCES['laminate-ml-8356.webp'] = {'product': 'Mantra Lam Roman Fabric Ivory', 'code': 'ML-8356', 'brand': 'Mantra Lam', 'catalogue_id': 'MDW-LAM-285213-01'}

# 7. Cane — Rattanex Star Natural Dark (catalogue image; oval vignette cropped away)
d = os.path.join(ROOT, 'public/images/products/MDW-WEB-169573-05')
im = local('images/products/MDW-WEB-169573-05/' + sorted(os.listdir(d))[0])
save(center_crop(im, 0.5), 'cane-rtx-star-dark.webp', (512, 512))
SOURCES['cane-rtx-star-dark.webp'] = {'product': 'Rattanex Star Natural Dark cane webbing', 'code': 'RTX-Star-Natural-Dark', 'brand': 'Rattanex', 'catalogue_id': 'MDW-WEB-169573-05'}

# 8. Wood laminate — Axilam 1360 ISH Cerejeira Walnut (catalogue image)
d = os.path.join(ROOT, 'public/images/products/MDW-AXI-285940-01')
im = local('images/products/MDW-AXI-285940-01/' + sorted(os.listdir(d))[0])
w, h = im.size
save(im.crop((int(w * .08), int(h * .1), int(w * .92), int(h * .86))), 'laminate-axilam-1360.webp', (512, 512))
SOURCES['laminate-axilam-1360.webp'] = {'product': 'Axilam Cerejeira Walnut 1.25 mm', 'code': '1360 ISH', 'brand': 'Axilam', 'catalogue_id': 'MDW-AXI-285940-01'}

with open(os.path.join(OUT, 'SOURCES.json'), 'w', encoding='utf-8') as f:
    json.dump(SOURCES, f, indent=2)
print('done ->', OUT)
