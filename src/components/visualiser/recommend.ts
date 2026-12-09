// "What would look best?" — a transparent colour-harmony recommender.
// It reads the room around the selected surface (everything outside the mask) and scores each
// swatch on three interior-design rules of thumb, then keeps the list varied.
//   1. Contrast: the new surface should separate from its surroundings, not vanish or shout.
//   2. Temperature: warm rooms take warm finishes, cool rooms cool ones; neutrals suit both.
//   3. Echo: repeating a colour already in the room (floor, sofa, curtains) ties it together.
// It only looks at colour and lightness — it cannot judge style, so we say so in the UI.

export interface Swatch {
  id: string; code: string; name: string; group: 'laminate' | 'panel' | 'cane';
  collection: string | null; category: string; src: string;
  L: number; a: number; b: number; C: number; h: number; grain: number;
}
export interface RoomColours {
  L: number; a: number; b: number; C: number;
  palette: { L: number; a: number; b: number; w: number }[];
  surface: { L: number; a: number; b: number } | null;
}
export interface Pick { swatch: Swatch; score: number; reason: string }

function toLab(r: number, g: number, b: number): [number, number, number] {
  const f = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const R = f(r), G = f(g), B = f(b);
  const x = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, y = 0.2126 * R + 0.7152 * G + 0.0722 * B, z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const k = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * k(y) - 16, 500 * (k(x) - k(y)), 200 * (k(y) - k(z))];
}
const dE = (p: { L: number; a: number; b: number }, q: { L: number; a: number; b: number }) => Math.hypot(p.L - q.L, p.a - q.a, p.b - q.b);
const bell = (x: number, mu: number, sd: number) => Math.exp(-((x - mu) ** 2) / (2 * sd * sd));

export function analyseRoom(img: ImageData, mask: Uint8Array): RoomColours {
  const out: [number, number, number][] = [], inside: [number, number, number][] = [];
  const d = img.data, n = mask.length, step = Math.max(1, Math.floor(n / 24000));
  for (let i = 0; i < n; i += step) {
    const lab = toLab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
    (mask[i] > 128 ? inside : out).push(lab);
  }
  const src = out.length > 200 ? out : inside;
  const mean = (arr: [number, number, number][]) => arr.reduce((s, p) => [s[0] + p[0], s[1] + p[1], s[2] + p[2]], [0, 0, 0]).map((v) => v / Math.max(arr.length, 1));
  const [L, a, b] = mean(src);
  // k-means (k = 5) for the room's main colours
  let cents = Array.from({ length: 5 }, (_, i) => src[Math.floor(((i + 0.5) / 5) * src.length)] ?? [50, 0, 0]);
  let groups: [number, number, number][][] = [];
  for (let it = 0; it < 8; it++) {
    groups = cents.map(() => []);
    for (const p of src) {
      let best = 0, bd = Infinity;
      cents.forEach((c, j) => { const dd = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (dd < bd) { bd = dd; best = j; } });
      groups[best].push(p);
    }
    cents = groups.map((g, j) => (g.length ? (mean(g) as [number, number, number]) : cents[j]));
  }
  const palette = cents.map((c, j) => ({ L: c[0], a: c[1], b: c[2], w: groups[j].length / src.length })).filter((p) => p.w > 0.06).sort((x, y) => y.w - x.w);
  const s = inside.length ? mean(inside) : null;
  return { L, a, b, C: Math.hypot(a, b), palette, surface: s ? { L: s[0], a: s[1], b: s[2] } : null };
}

export function recommend(room: RoomColours, swatches: Swatch[], count = 12): Pick[] {
  const warmRoom = room.b > 10 && room.b > room.a * 0.6;
  const coolRoom = room.b < 4;
  const scored = swatches.map((sw) => {
    const contrast = Math.abs(sw.L - room.L);
    const sContrast = bell(contrast, 24, 14);
    const neutral = sw.C < 9;
    const sTemp = neutral ? 0.8 : bell(sw.b, warmRoom ? Math.max(room.b * 1.2, 16) : coolRoom ? 2 : room.b, 14);
    const echoes = room.palette.map((p) => ({ p, d: dE(sw, p) }));
    const nearest = echoes.sort((x, y) => x.d - y.d)[0];
    const sEcho = nearest ? bell(nearest.d, 0, 16) * Math.min(1, nearest.p.w * 3) : 0;
    const restraint = sw.C > 35 ? (room.C < 8 ? 0.75 : 0.45) : 1;
    const same = room.surface && dE(sw, room.surface) < 8 ? 0.6 : 1; // don't suggest what's already there
    const parts = { contrast: 0.38 * sContrast, temp: 0.32 * sTemp, echo: 0.3 * sEcho };
    const score = (parts.contrast + parts.temp + parts.echo) * restraint * same;
    const top = (Object.entries(parts) as [keyof typeof parts, number][]).sort((x, y) => y[1] - x[1])[0][0];
    const reason =
      top === 'echo' ? 'Picks up a colour already in your room'
      : top === 'temp' ? (neutral ? 'A neutral that sits easily with your palette' : warmRoom ? 'Warm tone to match the warmth of your room' : coolRoom ? 'Cool tone to suit your room’s cool palette' : 'Balanced tone for your room’s light')
      : sw.L > room.L ? 'Lighter than its surroundings — opens the space up' : 'Darker than its surroundings — reads as a feature';
    return { swatch: sw, score, reason };
  }).sort((x, y) => y.score - x.score);

  // keep the shortlist varied: no near-duplicates, at most three from one collection
  const picks: Pick[] = [];
  const perColl = new Map<string, number>();
  for (const s of scored) {
    if (picks.length >= count) break;
    const key = s.swatch.collection ?? s.swatch.category;
    if ((perColl.get(key) ?? 0) >= 3) continue;
    if (picks.some((p) => dE(p.swatch, s.swatch) < 7)) continue;
    picks.push(s);
    perColl.set(key, (perColl.get(key) ?? 0) + 1);
  }
  return picks;
}
