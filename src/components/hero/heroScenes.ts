// Scroll film for the homepage hero. Every frame is a manufacturer render from the
// company Drive (see public/hero/SOURCES.json). Codes are the ones printed in the
// matching Mystic E-catalogue; scenes without a verified code show the collection only.

export interface HeroScene {
  id: string;
  /** file stem in public/hero: <img>-1280.webp / <img>-2400.webp */
  img: string;
  /** horizontal focus (0–100 %) kept in frame on narrow screens */
  focus: number;
  /** camera move across the scene: start scale, pan direction (-1 left, 1 right) */
  zoom: number;
  pan: -1 | 0 | 1;
  kicker: string;
  title: string[];
  body: string;
  shown?: { label: string; collection: string };
}

export const HERO_SCENES: HeroScene[] = [
  {
    id: 'intro',
    img: 'alabaster-413',
    focus: 62,
    zoom: 1.12,
    pan: 0,
    kicker: 'Mantra Lam Studio · Bengaluru · Since 1998',
    title: ['Where surfaces', 'become identity.'],
    body: 'Louvers, alabaster, charcoal, acrylic and laminates — shown the way real rooms wear them. Scroll to walk through.',
    shown: { label: '2 mm Alabaster · MN-413', collection: 'alabaster-2mm' },
  },
  {
    id: 'luvana',
    img: 'luvana-91211',
    focus: 50,
    zoom: 1.1,
    pan: 1,
    kicker: 'Wall louvers',
    title: ['Warm grain,', 'quiet rhythm.'],
    body: 'Luvana 9.5 × 1 ft louvers carry timber texture across a full wall in a single run.',
    shown: { label: 'Luvana · MN-91211', collection: 'luvana' },
  },
  {
    id: 'carbon',
    img: 'carbon-64',
    focus: 55,
    zoom: 1.1,
    pan: -1,
    kicker: 'Charcoal panels',
    title: ['Depth without', 'the weight.'],
    body: 'Carbon charcoal panels in 8 × 2 ft sheets, for the wall behind a sofa, bed or TV unit.',
    shown: { label: 'Carbon charcoal panels', collection: 'carbon-charcoal' },
  },
  {
    id: 'tuscany',
    img: 'tuscany5-172',
    focus: 70,
    zoom: 1.12,
    pan: 1,
    kicker: 'Exotic louvers',
    title: ['Stone meets', 'timber.'],
    body: 'Tuscany 5 louvers set beside a marble wall — two textures, one composed elevation.',
    shown: { label: 'Tuscany 5 · MN-172', collection: 'tuscany-5' },
  },
  {
    id: 'lystra',
    img: 'lystra-933',
    focus: 45,
    zoom: 1.1,
    pan: 0,
    kicker: 'Backlit panels',
    title: ['Light from', 'within.'],
    body: 'Lystra 8 × 4 ft backlit panels turn the TV wall into the room’s softest light.',
    shown: { label: 'Lystra · MN-933', collection: 'lystra' },
  },
  {
    id: 'dining',
    img: 'carbon-65',
    focus: 60,
    zoom: 1.1,
    pan: -1,
    kicker: 'Dining spaces',
    title: ['Set the', 'table’s mood.'],
    body: 'A deep charcoal wall frames the dining corner and lets the timber arch glow.',
    shown: { label: 'Carbon charcoal panels', collection: 'carbon-charcoal' },
  },
  {
    id: 'texture',
    img: 'tuscany5-9507',
    focus: 55,
    zoom: 1.12,
    pan: 1,
    kicker: 'Textured louvers',
    title: ['Texture you', 'can feel.'],
    body: 'Raking light across Tuscany 5 louvers picks out every groove and shadow.',
    shown: { label: 'Tuscany 5 · MN-9507', collection: 'tuscany-5' },
  },
  {
    id: 'finale',
    img: 'oxido-9528',
    focus: 50,
    zoom: 1.08,
    pan: 0,
    kicker: 'The full collection',
    title: ['One studio.', 'Every surface.'],
    body: 'Louvers, panels, acrylics and laminates from the Mantra Lam and Mystic ranges — with samples at our Mysore Road showroom.',
    shown: { label: 'Oxido · MN-9528', collection: 'oxido' },
  },
];
