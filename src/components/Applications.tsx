import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { driveImage } from '../lib/drive';

interface Space {
  title: string;
  note: string;
  /** Drive file id (allowlisted collection media) */
  id: string;
  collection: string;
  material: string;
  kind: 'Installation' | 'Manufacturer render' | 'Manufacturer photo';
  span?: 'wide' | 'tall';
}

// Real photographs from the Drive library: installations where we have them, otherwise the
// manufacturers' own renders — each one says which it is.
const SPACES: Space[] = [
  { title: 'Backlit ceilings', note: 'Light passes through the stone, so the whole ceiling glows.', id: '13-od9zGJ9GAD92PgtuOqsQPobGsAtZ9W', collection: 'acrylic-resin-alabaster', material: 'Acrylic resin alabaster', kind: 'Installation', span: 'wide' },
  { title: 'Reception desks', note: 'A front desk people remember.', id: '1eGhpM6IDUjeBBZi_7mnqFfxVIdxe6Lou', collection: 'acrylic-resin-alabaster', material: 'Acrylic resin alabaster', kind: 'Installation' },
  { title: 'Living rooms', note: 'A full-height louvered wall behind the sofa.', id: '1hoSHFqMYl54Ew4i_mtINxYOE19gpyaYW', collection: 'tuscany-5', material: 'Tuscany 5 · MN 177', kind: 'Manufacturer render', span: 'tall' },
  { title: 'Retail & display', note: 'Lit counters that show off the product on top.', id: '1nr9mvNYi2o2LDNPlSRVTZE0FKz2NZiQz', collection: 'acrylic-resin-alabaster', material: 'Acrylic resin alabaster', kind: 'Installation' },
  { title: 'Wardrobes', note: 'Cane webbing on shutters lets the wardrobe breathe.', id: '13oJ0O-iMmr6SoqsFTq316jADoJNub1lD', collection: 'rattanex', material: 'Rattanex · Square natural dark', kind: 'Manufacturer photo', span: 'tall' },
  { title: 'Lobbies & corridors', note: 'Long runs of backlit panels for public spaces.', id: '1YRGJazAO3sas1eM5UWRbE9KraIp318C7', collection: 'acrylic-resin-alabaster', material: 'Acrylic resin alabaster', kind: 'Installation', span: 'wide' },
  { title: 'Bedrooms', note: 'Louvers framing the headboard wall.', id: '177-BGKy3-1MIOpz0lH-8ED08Cfw2jjYg', collection: 'tuscany-6', material: 'Tuscany 6 · MN 8618', kind: 'Manufacturer render' },
  { title: 'TV & feature walls', note: 'Backlit borders around the TV wall.', id: '1ltOB4f2FQBA7Oz0BrCXuG6HeX_u33pXE', collection: 'acrylic-resin-alabaster', material: 'Acrylic resin alabaster', kind: 'Installation', span: 'tall' },
  { title: 'Passages & doors', note: 'Louvers carried down a corridor wall.', id: '10dmblTKltm9GYUzx6Lv_KaYceAcYm0OS', collection: 'tuscany-5', material: 'Tuscany 5 louvers', kind: 'Installation' },
];

export const Applications: React.FC<{ onOpenCollection?: (slug: string) => void }> = ({ onOpenCollection }) => (
  <section id="applications" className="ap">
    <div className="ap-wrap">
      <header className="ap-head">
        <div>
          <span className="ap-kicker">Applications</span>
          <h2 className="section-title">Where it goes.</h2>
        </div>
        <p className="ap-lede">
          Real installations and manufacturer photography: ceilings, counters, wardrobes and walls. Tap any picture to see the full range behind it.
        </p>
      </header>

      <div className="ap-grid">
        {SPACES.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`ap-card${s.span ? ` ap-card--${s.span}` : ''}`}
            onClick={() => onOpenCollection?.(s.collection)}
          >
            <img
              src={driveImage(s.id, 1200)}
              srcSet={`${driveImage(s.id, 700)} 700w, ${driveImage(s.id, 1200)} 1200w, ${driveImage(s.id, 1800)} 1800w`}
              sizes="(min-width: 1024px) 40vw, (min-width: 640px) 50vw, 100vw"
              alt={`${s.title}: ${s.material}`}
              loading="lazy"
              referrerPolicy="no-referrer"
            />
            <span className="ap-kind">{s.kind}</span>
            <span className="ap-cap">
              <span className="ap-title">{s.title} <ArrowUpRight size={16} /></span>
              <span className="ap-note">{s.note}</span>
              <span className="ap-mat">{s.material}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  </section>
);
