"""AI-enhance the website's own product photos that have no sharper source.

Many of the 80 website products only exist as small marketplace photos (107-500 px) that were
enlarged earlier and look soft. This runs Real-ESRGAN x4plus (a super-resolution network that
restores detail in the SAME picture; it does not redraw, recolour or change the design) on the
laminate photo of each such product, keeps the colour of the original exactly (the network's
output is re-toned to the source's colour statistics), and writes:

  public/images/enhanced/<productId>.webp      ~1200 px, the enhanced photo
  src/data/site-photo-enhanced.json            { productId: "images/enhanced/<id>.webp" }

The original photo stays in each product's gallery. Products that already have a Drive photo or
a sharper catalogue crop (src/data/product-media.json, src/data/site-image-upgrades.json) are skipped.

Usage: python scripts/enhance-site-photos.py <RealESRGAN_x4plus.pth> [productId ...]
Weights: https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.0/RealESRGAN_x4plus.pth
"""
import json, sys
from pathlib import Path
import numpy as np
import torch
from torch import nn
import torch.nn.functional as F
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/images/enhanced'
TARGET = 1200  # long side of the published photo
MIN_SSIM = 0.855  # fidelity gate: the result, shrunk back to the original's size, must match its structure


def box(x, k=7):
    c = np.cumsum(np.cumsum(np.pad(x, ((1, 0), (1, 0))), 0), 1)
    return (c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]) / k / k


def ssim(a, b):
    a = np.asarray(a.convert('L'), np.float64); b = np.asarray(b.convert('L'), np.float64)
    c1, c2 = (0.01 * 255) ** 2, (0.03 * 255) ** 2
    ma, mb = box(a), box(b)
    va, vb, cov = box(a * a) - ma * ma, box(b * b) - mb * mb, box(a * b) - ma * mb
    return float((((2 * ma * mb + c1) * (2 * cov + c2)) / ((ma * ma + mb * mb + c1) * (va + vb + c2))).mean())


# ---- RRDBNet (the Real-ESRGAN x4plus generator) ----
class RDB(nn.Module):
    def __init__(self, nf=64, gc=32):
        super().__init__()
        self.conv1 = nn.Conv2d(nf, gc, 3, 1, 1)
        self.conv2 = nn.Conv2d(nf + gc, gc, 3, 1, 1)
        self.conv3 = nn.Conv2d(nf + 2 * gc, gc, 3, 1, 1)
        self.conv4 = nn.Conv2d(nf + 3 * gc, gc, 3, 1, 1)
        self.conv5 = nn.Conv2d(nf + 4 * gc, nf, 3, 1, 1)
        self.lrelu = nn.LeakyReLU(0.2, True)

    def forward(self, x):
        x1 = self.lrelu(self.conv1(x))
        x2 = self.lrelu(self.conv2(torch.cat((x, x1), 1)))
        x3 = self.lrelu(self.conv3(torch.cat((x, x1, x2), 1)))
        x4 = self.lrelu(self.conv4(torch.cat((x, x1, x2, x3), 1)))
        return self.conv5(torch.cat((x, x1, x2, x3, x4), 1)) * 0.2 + x


class RRDB(nn.Module):
    def __init__(self, nf=64):
        super().__init__()
        self.rdb1, self.rdb2, self.rdb3 = RDB(nf), RDB(nf), RDB(nf)

    def forward(self, x):
        return self.rdb3(self.rdb2(self.rdb1(x))) * 0.2 + x


class RRDBNet(nn.Module):
    def __init__(self, nf=64, nb=23):
        super().__init__()
        self.conv_first = nn.Conv2d(3, nf, 3, 1, 1)
        self.body = nn.Sequential(*[RRDB(nf) for _ in range(nb)])
        self.conv_body = nn.Conv2d(nf, nf, 3, 1, 1)
        self.conv_up1 = nn.Conv2d(nf, nf, 3, 1, 1)
        self.conv_up2 = nn.Conv2d(nf, nf, 3, 1, 1)
        self.conv_hr = nn.Conv2d(nf, nf, 3, 1, 1)
        self.conv_last = nn.Conv2d(nf, 3, 3, 1, 1)
        self.lrelu = nn.LeakyReLU(0.2, True)

    def forward(self, x):
        feat = self.conv_first(x)
        feat = feat + self.conv_body(self.body(feat))
        feat = self.lrelu(self.conv_up1(F.interpolate(feat, scale_factor=2, mode='nearest')))
        feat = self.lrelu(self.conv_up2(F.interpolate(feat, scale_factor=2, mode='nearest')))
        return self.conv_last(self.lrelu(self.conv_hr(feat)))


def load(weights):
    net = RRDBNet()
    state = torch.load(weights, map_location='cpu', weights_only=True)
    net.load_state_dict(state.get('params_ema', state.get('params', state)))
    return net.eval()


@torch.no_grad()
def upscale(net, img, tile=192, pad=12):
    a = torch.from_numpy(np.asarray(img, np.float32) / 255).permute(2, 0, 1)[None]
    _, _, h, w = a.shape
    out = torch.zeros(1, 3, h * 4, w * 4)
    for y in range(0, h, tile):
        for x in range(0, w, tile):
            y0, x0, y1, x1 = max(0, y - pad), max(0, x - pad), min(h, y + tile + pad), min(w, x + tile + pad)
            o = net(a[:, :, y0:y1, x0:x1]).clamp(0, 1)
            ty, tx = (y - y0) * 4, (x - x0) * 4
            th, tw = min(tile, h - y) * 4, min(tile, w - x) * 4
            out[:, :, y * 4:y * 4 + th, x * 4:x * 4 + tw] = o[:, :, ty:ty + th, tx:tx + tw]
    return Image.fromarray((out[0].permute(1, 2, 0).numpy() * 255).round().astype(np.uint8))


def match_colour(result, source):
    """Keep the original colour: match the per-channel mean and spread of the source photo."""
    r = np.asarray(result, np.float32)
    s = np.asarray(source.resize(result.size, Image.LANCZOS), np.float32)
    for c in range(3):
        rm, rs, sm, ss = r[..., c].mean(), r[..., c].std() + 1e-6, s[..., c].mean(), s[..., c].std()
        r[..., c] = (r[..., c] - rm) * (ss / rs) + sm
    return Image.fromarray(np.clip(r, 0, 255).astype(np.uint8))


def true_size(img):
    """Earlier enlargements carry no extra detail: shrink back to the detail actually present
    (where a 2x downscale + upscale loses almost nothing), so the network restores real pixels."""
    a = np.asarray(img.convert('L'), np.float32)
    best = img
    for k in (2, 3, 4):
        small = img.resize((max(32, img.width // k), max(32, img.height // k)), Image.LANCZOS)
        back = np.asarray(small.resize(img.size, Image.LANCZOS).convert('L'), np.float32)
        if np.abs(back - a).mean() < 2.2:
            best = small
    return best


def main():
    weights, only = sys.argv[1], set(sys.argv[2:])
    site = json.loads((ROOT / 'src/data/catalogue.json').read_text(encoding='utf-8'))
    skip = set(json.loads((ROOT / 'src/data/product-media.json').read_text(encoding='utf-8')))
    skip |= set(json.loads((ROOT / 'src/data/site-image-upgrades.json').read_text(encoding='utf-8')))
    out_json = ROOT / 'src/data/site-photo-enhanced.json'
    done = json.loads(out_json.read_text(encoding='utf-8')) if out_json.exists() else {}
    net = load(weights)
    OUT.mkdir(parents=True, exist_ok=True)
    for p in site:
        if p['id'] in skip or (only and p['id'] not in only):
            continue
        # the laminate photo, not the thin edge-band strip
        photos = [g for g in [p['primary_image'], *p.get('gallery', [])] if g and g != p.get('edgeband_image')]
        src = ROOT / 'public' / photos[0].lstrip('./')
        img = Image.open(src).convert('RGB')
        if max(img.size) >= 1400:
            continue  # already large
        base = true_size(img)
        k0 = (TARGET / 4) / max(base.size)  # the network is 4x: feed ~300 px to get ~1200 px
        if k0 > 1:
            base = base.resize((round(base.width * k0), round(base.height * k0)), Image.LANCZOS)
        big = upscale(net, base)
        k = TARGET / max(big.size)
        if k < 1:
            big = big.resize((round(big.width * k), round(big.height * k)), Image.LANCZOS)
        big = match_colour(big, img)
        score = ssim(img, big.resize(img.size, Image.LANCZOS))
        if score < MIN_SSIM or max(big.size) < max(img.size) * 1.3:
            # the network invented or smoothed texture (or gained nothing): keep the original photo
            print(p['id'], p['design_code'], f'rejected (fidelity {score:.3f})', flush=True)
            done.pop(p['id'], None)
            continue
        dst = OUT / f"{p['id']}.webp"
        big.save(dst, 'WEBP', quality=84, method=6)
        done[p['id']] = f'images/enhanced/{dst.name}'
        print(p['id'], p['design_code'], img.size, '->', base.size, '->', big.size, flush=True)
        out_json.write_text(json.dumps(done, indent=1), encoding='utf-8')


if __name__ == '__main__':
    main()
