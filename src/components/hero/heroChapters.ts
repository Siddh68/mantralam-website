// Copy and product attribution for each chapter of the Surface Study.
// "shown" names the exact product whose photography textures that surface.
export interface HeroChapter {
  id: 'intro' | 'louver' | 'laminate' | 'feature' | 'cane' | 'finale';
  index: string;
  kicker: string;
  title: string[];
  body: string;
  shown?: { label: string; productId?: string; collection?: string };
}

export const HERO_CHAPTERS: HeroChapter[] = [
  {
    id: 'intro',
    index: '00',
    kicker: 'Mantra Lam Studio · Bengaluru · Since 1998',
    title: ['Where surfaces', 'become identity.'],
    body: 'A study of one wall, finished five ways. Scroll to watch real Mantra Lam surfaces meet light.',
  },
  {
    id: 'louver',
    index: '01',
    kicker: 'Louvers & fluted panels',
    title: ['Rhythm you', 'can feel.'],
    body: 'Fins catch raking light and turn a flat wall into depth, shadow and pace.',
    shown: { label: 'Prive XL · MN-9118 · Mystic', collection: 'prive-premium-louvers' },
  },
  {
    id: 'laminate',
    index: '02',
    kicker: 'Decorative laminates',
    title: ['The surface you', 'touch every day.'],
    body: 'Fabric, woodgrain, solid and gloss finishes, pressed onto furniture with matching edge bands.',
    shown: { label: 'ML-8356 Roman Fabric Ivory · Mantra Lam', productId: 'MDW-LAM-285213-01' },
  },
  {
    id: 'feature',
    index: '03',
    kicker: 'Alabaster & onyx panels',
    title: ['Light passes', 'through.'],
    body: 'After dark, a backlit panel reveals the veins inside the stone.',
    shown: { label: '2 mm Alabaster MN-413 · Mystic', collection: 'alabaster-2mm-luxxuronyx' },
  },
  {
    id: 'cane',
    index: '04',
    kicker: 'Natural cane webbing',
    title: ['Woven by hand,', 'framed in wood.'],
    body: 'Rattan webbing unrolled into wardrobe shutters, headboards and screens.',
    shown: { label: 'Rattanex Star Natural Dark', productId: 'MDW-WEB-169573-05' },
  },
  {
    id: 'finale',
    index: '05',
    kicker: 'The full collection',
    title: ['One wall.', 'Every surface.'],
    body: 'Laminates, louvers, acrylics, alabaster, charcoal and PU stone panels, cane and boards, all in one Bengaluru showroom.',
  },
];
