import { useEffect, useMemo, useState } from 'react';
import { Search, ArrowUpRight } from 'lucide-react';
import type { Product } from '../../types';
import { type Collection, categoryRank, loadLibrary } from '../../lib/collections';
import { sized } from '../../lib/drive';
import { CollectionPanel } from './CollectionPanel';

interface Props {
  /** slug of the collection to open (e.g. from the hero); null closes it */
  open: string | null;
  onOpen: (slug: string | null) => void;
  onSelectProduct: (p: Product) => void;
  onEnquire: (p: Product) => void;
  onAddToEnquiry: (p: Product) => void;
}

const HASH = '#collection/';
const count = (n: number, word: string) => (n ? `${n.toLocaleString('en-IN')} ${word}${n === 1 ? '' : 's'}` : '');

export function DriveCollections({ open, onOpen, onSelectProduct, onEnquire, onAddToEnquiry }: Props) {
  const [all, setAll] = useState<Collection[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');

  useEffect(() => {
    loadLibrary().then(setAll, () => setFailed(true));
  }, []);

  // deep links: #collection/<slug> opens that collection, and the hash follows the open panel
  useEffect(() => {
    const read = () => location.hash.startsWith(HASH) && onOpen(decodeURIComponent(location.hash.slice(HASH.length)));
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, [onOpen]);
  useEffect(() => {
    if (open) {
      if (location.hash !== HASH + open) history.replaceState(null, '', HASH + open);
    } else if (location.hash.startsWith(HASH)) {
      history.replaceState(null, '', location.pathname + location.search);
    }
  }, [open]);

  const categories = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of all ?? []) m.set(c.category, (m.get(c.category) ?? 0) + 1);
    return [['All', all?.length ?? 0] as const, ...[...m.entries()].sort((a, b) => categoryRank(a[0]) - categoryRank(b[0]))];
  }, [all]);

  const { list, designHits } = useMemo(() => {
    const s = q.trim().toLowerCase();
    const norm = s.replace(/[\s-]/g, '');
    const inCat = (all ?? []).filter((c) => cat === 'All' || c.category === cat);
    if (!s) return { list: inCat, designHits: new Map<string, number>() };
    const hits = new Map<string, number>();
    const list = inCat.filter((c) => {
      const n = norm.length >= 2 ? c.products.filter((p) => p.code.toLowerCase().replace(/[\s-]/g, '').includes(norm)).length : 0;
      if (n) hits.set(c.slug, n);
      return n > 0 || c.name.toLowerCase().includes(s) || c.category.toLowerCase().includes(s);
    });
    return { list, designHits: hits };
  }, [all, cat, q]);

  const totals = useMemo(() => {
    const t = { designs: 0, photos: 0, videos: 0 };
    for (const c of all ?? []) { t.designs += c.products.length; t.photos += c.images.length; t.videos += c.videos.length; }
    return t;
  }, [all]);

  const current = open ? all?.find((c) => c.slug === open) : undefined;

  return (
    <section id="collections" className="dc">
      <div className="dc-wrap">
        <header className="dc-head">
          <div>
            <span className="dc-kicker">The collections</span>
            <h2 className="section-title">Every range, in full.</h2>
          </div>
          <p className="dc-lede">
            Louvers, charcoal and stone panels, alabaster, acrylics and cane — straight from the manufacturers' own catalogues and photography.
            {all && (
              <span className="dc-stats">
                {all.length} collections · {totals.designs.toLocaleString('en-IN')} designs · {totals.photos.toLocaleString('en-IN')} photos · {totals.videos} videos
              </span>
            )}
          </p>
        </header>

        <div className="dc-controls">
          <div className="dc-cats" role="tablist" aria-label="Category">
            {categories.map(([name, n]) => (
              <button key={name} type="button" role="tab" aria-selected={cat === name} className={cat === name ? 'is-on' : ''} onClick={() => setCat(name)}>
                {name} <span>{n}</span>
              </button>
            ))}
          </div>
          <label className="dc-search">
            <Search size={15} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Collection or design code (e.g. MN 9805)" />
          </label>
        </div>

        {failed && <p className="dc-empty">The collection library could not load. Please refresh, or call us on +91 98452 36513.</p>}
        {!all && !failed && <div className="dc-grid">{Array.from({ length: 8 }, (_, i) => <div key={i} className="dc-card is-loading" />)}</div>}

        {all && (
          <div className="dc-grid">
            {list.map((c) => (
              <button key={c.slug} type="button" className="dc-card" onClick={() => onOpen(c.slug)}>
                <span className="dc-cover">
                  {c.cover ? <img referrerPolicy="no-referrer" src={sized(c.cover, 720)} alt="" loading="lazy" /> : <span className="dc-cover-none">{c.name}</span>}
                </span>
                <span className="dc-meta">
                  <span className="dc-cat">{c.category}</span>
                  <span className="dc-name">{c.name} <ArrowUpRight size={16} /></span>
                  <span className="dc-counts">
                    {[
                      count(c.products.length, 'design'),
                      count(c.images.length, 'photo'),
                      count(c.videos.length, 'video'),
                      count(c.pdfs.length, 'catalogue'),
                    ].filter(Boolean).join(' · ')}
                  </span>
                  {designHits.get(c.slug) && <span className="dc-hit">{designHits.get(c.slug)} matching design{designHits.get(c.slug)! > 1 ? 's' : ''}</span>}
                </span>
              </button>
            ))}
            {!list.length && <p className="dc-empty">Nothing matches “{q}”. Try a design code like 9805, or a name like Walluxe.</p>}
          </div>
        )}
      </div>

      {current && (
        <CollectionPanel
          key={current.slug}
          collection={current}
          initialQuery={designHits.get(current.slug) ? q.trim() : ''}
          onClose={() => onOpen(null)}
          onSelectProduct={onSelectProduct}
          onEnquire={onEnquire}
          onAddToEnquiry={onAddToEnquiry}
        />
      )}
    </section>
  );
}
