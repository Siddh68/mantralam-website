import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, ArrowUpRight, LayoutGrid, Layers, X, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Product } from '../../types';
import { type Collection, categoryRank, loadLibrary, toProduct } from '../../lib/collections';
import { sized } from '../../lib/drive';
import { ProductCard } from '../ProductCard';
import { CollectionPanel } from './CollectionPanel';

/** One catalogue: the website's own products and every design found in the manufacturers'
 *  catalogues, in one grid with one set of filters. */
interface Props {
  siteProducts: Product[];
  query: string;
  onQuery: (q: string) => void;
  /** category asked for from elsewhere on the page (e.g. a featured range) */
  category: string;
  onCategory: (c: string) => void;
  open: string | null;
  onOpen: (slug: string | null) => void;
  onSelectProduct: (p: Product) => void;
  onEnquire: (p: Product) => void;
  onAddToEnquiry: (p: Product) => void;
  onOpenAdmin: () => void;
}

interface Item { p: Product; category: string; range: string; slug: string | null; hasImage: boolean; site: boolean; quality: number }

const HASH = '#collection/';
const PAGE = 48;
/** pseudo-category: the products listed on the website (with prices) */
const OURS = 'Our products';
const digits = (s: string) => s.replace(/\D/g, '');
const norm = (s: string) => s.toLowerCase().replace(/[\s\-_.]/g, '');

/** Website product categories → the showroom categories used by the collections. */
function siteCategory(p: Product): string {
  const c = p.category.toLowerCase();
  if (/plywood/.test(c)) return 'Plywood & boards';
  if (/webbing/.test(c)) return 'Cane & rattan';
  if (/acrylic/.test(c)) return 'Acrylic & gloss sheets';
  if (/resin/.test(c)) return 'Decorative panels';
  if (/wall panel/.test(c)) return /louver/i.test(p.name + p.parent_listing_name) ? 'Louvers' : 'Charcoal panels';
  return 'Laminates';
}
/** A readable range name for a website product (its listing titles are supplier wording). */
function siteRange(p: Product): string {
  const t = `${p.name} ${p.parent_listing_name}`;
  if (/axilam/i.test(t)) return 'Axilam laminates';
  if (/mantra lam/i.test(t)) return 'Mantra Lam laminates';
  if (/plywood/i.test(t)) return 'Plywood & boards';
  if (/sunmica|slim mica|phenolic|laminate sheet/i.test(t)) return 'Sunmica, phenolic & other laminates';
  if (/rattanex/i.test(t)) return 'Rattanex cane webbing';
  return p.parent_listing_name || p.category;
}
/** The collection a website product belongs to, when its code says so unambiguously. */
function siteCollection(p: Product): string | null {
  const code = p.design_code.toUpperCase();
  if (/^(ML|FB|MB)-/.test(code) && /mantra lam/i.test(p.name)) return 'mantralam-laminates';
  if (code.startsWith('RTX')) return 'rattanex';
  if (/^IN-\d/.test(code)) return 'indygo';
  if (/^MN-\d/.test(code) && /charcoal/i.test(p.parent_listing_name)) return 'carbon-charcoal';
  return null;
}

export function Catalogue(props: Props) {
  const { siteProducts, query, onQuery, category, onCategory, open, onOpen, onSelectProduct, onEnquire, onAddToEnquiry, onOpenAdmin } = props;
  const [lib, setLib] = useState<Collection[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState<'designs' | 'ranges'>('designs');
  const [range, setRange] = useState('');
  const [page, setPage] = useState(1);
  const nextRange = useRef('');

  useEffect(() => { loadLibrary().then(setLib, () => setFailed(true)); }, []);

  // deep links: #collection/<slug> opens that range, and the hash follows the open panel
  useEffect(() => {
    const read = () => location.hash.startsWith(HASH) && onOpen(decodeURIComponent(location.hash.slice(HASH.length)));
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, [onOpen]);
  useEffect(() => {
    if (open) { if (location.hash !== HASH + open) history.replaceState(null, '', HASH + open); }
    else if (location.hash.startsWith(HASH)) history.replaceState(null, '', location.pathname + location.search);
  }, [open]);

  const items = useMemo<Item[]>(() => {
    const names = new Map((lib ?? []).map((c) => [c.slug, c.name]));
    const out: Item[] = siteProducts.map((p) => {
      const slug = siteCollection(p);
      return { p, category: siteCategory(p), range: (slug && names.get(slug)) || siteRange(p), slug, hasImage: !!p.primary_image, site: true, quality: 2 };
    });
    // a catalogue design that is already a website product (same range, same code) is shown once
    const taken = new Set(out.filter((i) => i.slug).map((i) => `${i.slug}|${digits(i.p.design_code)}`));
    for (const c of lib ?? []) {
      if (c.category === 'Catalogues') continue;
      for (const cp of c.products) {
        if (digits(cp.code) && taken.has(`${c.slug}|${digits(cp.code)}`)) continue;
        const p = toProduct(cp, c);
        out.push({ p, category: c.category, range: c.name, slug: c.slug, hasImage: !!p.primary_image, site: false, quality: cp.image?.drive ? 3 : cp.image?.excerpt ? 1 : 2 });
      }
    }
    return out;
  }, [siteProducts, lib]);

  const categories = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of items) m.set(i.category, (m.get(i.category) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => categoryRank(a[0]) - categoryRank(b[0]));
  }, [items]);

  const ranges = useMemo(() => {
    const m = new Map<string, { name: string; slug: string | null; n: number }>();
    for (const i of items) {
      if (category !== 'All' && (category === OURS ? !i.site : i.category !== category)) continue;
      const r = m.get(i.range) ?? { name: i.range, slug: i.slug, n: 0 };
      r.n++; r.slug ??= i.slug;
      m.set(i.range, r);
    }
    return [...m.values()].sort((a, b) => b.n - a.n);
  }, [items, category]);

  const filtered = useMemo(() => {
    const s = query.trim().toLowerCase();
    const ns = norm(s);
    return items
      .filter((i) => (category === 'All' || (category === OURS ? i.site : i.category === category)) && (!range || i.range === range))
      .filter((i) => !s || norm(i.p.design_code).includes(ns) || i.p.name.toLowerCase().includes(s) || i.range.toLowerCase().includes(s)
        || i.p.colour.toLowerCase().includes(s) || i.category.toLowerCase().includes(s))
      // category order, and within a category the best photographs first
      // our own products first, then by category, best photographs first
      .sort((a, b) => Number(b.site) - Number(a.site) || categoryRank(a.category) - categoryRank(b.category) || b.quality - a.quality);
  }, [items, category, range, query]);

  useEffect(() => setPage(1), [category, range, query]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const goPage = (n: number) => { setPage(n); document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth' }); };
  useEffect(() => { setRange(nextRange.current); nextRange.current = ''; }, [category]);

  // range cards: the Drive collections, plus website ranges that have no collection of their own
  const rangeCards = useMemo(() => {
    const cards: { key: string; name: string; category: string; cover: string | null; counts: string; slug: string | null }[] = [];
    const n = (x: number, w: string) => (x ? `${x.toLocaleString('en-IN')} ${w}${x === 1 ? '' : 's'}` : '');
    for (const c of lib ?? []) {
      if (c.category === 'Catalogues') continue;
      const designs = items.filter((i) => i.slug === c.slug).length;
      cards.push({ key: c.slug, name: c.name, category: c.category, cover: c.cover, slug: c.slug,
        counts: [n(designs, 'design'), n(c.images.length, 'photo'), n(c.videos.length, 'video'), n(c.pdfs.length, 'catalogue')].filter(Boolean).join(' · ') });
    }
    const siteOnly = new Map<string, Item[]>();
    for (const i of items) if (i.site && !i.slug) siteOnly.set(i.range, [...(siteOnly.get(i.range) ?? []), i]);
    for (const [name, list] of siteOnly) cards.push({ key: `site:${name}`, name, category: list[0].category, cover: list[0].p.primary_image || null, slug: null, counts: n(list.length, 'design') });
    return cards.sort((a, b) => categoryRank(a.category) - categoryRank(b.category));
  }, [lib, items]);
  const rangeCount = (cat: string) => rangeCards.filter((r) => cat === 'All' || r.category === cat).length;
  const visibleRanges = rangeCards.filter((r) => category === 'All' || category === OURS || r.category === category);
  const current = open ? lib?.find((c) => c.slug === open) : undefined;
  const rangeSlug = range ? ranges.find((r) => r.name === range)?.slug : null;

  return (
    <section id="catalogue" className="ct">
      <span id="collections" aria-hidden="true" />
      <div className="sx-wrap">
        <header className="ct-head">
          <div>
            <span className="sx-kicker">The catalogue</span>
            <h2 className="section-title">Every surface we supply.</h2>
          </div>
          <p className="ct-lede">
            Laminates, louvers, charcoal and stone panels, alabaster, acrylics and cane — every design from our own range and the manufacturers' catalogues, in one place.
            <span className="ct-stats">
              {items.length.toLocaleString('en-IN')} designs · {rangeCards.length || '…'} ranges · {items.filter((i) => i.site).length} with prices
            </span>
          </p>
        </header>

        <div className="ct-bar">
          <div className="ct-view" role="tablist" aria-label="View">
            <button type="button" role="tab" aria-selected={view === 'designs'} className={view === 'designs' ? 'is-on' : ''} onClick={() => setView('designs')}><LayoutGrid size={14} /> Designs</button>
            <button type="button" role="tab" aria-selected={view === 'ranges'} className={view === 'ranges' ? 'is-on' : ''} onClick={() => setView('ranges')}><Layers size={14} /> Ranges</button>
          </div>
          <label className="dc-search ct-search">
            <Search size={15} />
            <input value={query} onChange={(e) => { onQuery(e.target.value); setView('designs'); }} placeholder="Design code, colour or range (e.g. MN 9805, walnut)" />
            {query && <button type="button" onClick={() => onQuery('')} aria-label="Clear search"><X size={14} /></button>}
          </label>
        </div>

        <div className="dc-cats ct-cats" role="tablist" aria-label="Category">
          <button type="button" role="tab" aria-selected={category === 'All'} className={category === 'All' ? 'is-on' : ''} onClick={() => onCategory('All')}>
            All <span>{view === 'ranges' ? rangeCards.length : items.length.toLocaleString('en-IN')}</span>
          </button>
          {view === 'designs' && (
            <button type="button" role="tab" aria-selected={category === OURS} className={`ct-ours${category === OURS ? ' is-on' : ''}`} onClick={() => onCategory(OURS)}>
              {OURS} <span>{items.filter((i) => i.site).length}</span>
            </button>
          )}
          {categories.map(([name, n]) => (
            <button key={name} type="button" role="tab" aria-selected={category === name} className={category === name ? 'is-on' : ''} onClick={() => onCategory(name)}>
              {name} <span>{view === 'ranges' ? rangeCount(name) : n}</span>
            </button>
          ))}
        </div>

        {failed && <p className="dc-empty">Part of the catalogue could not load. Please refresh, or call us on +91 98452 36513.</p>}

        {view === 'designs' ? (
          <>
            {category !== 'All' && category !== OURS && ranges.length > 1 && (
              <div className="ct-ranges">
                <select value={range} onChange={(e) => setRange(e.target.value)} aria-label="Range">
                  <option value="">All ranges in {category}</option>
                  {ranges.map((r) => <option key={r.name} value={r.name}>{r.name} ({r.n})</option>)}
                </select>
                {rangeSlug && (
                  <button type="button" className="ct-range-link" onClick={() => onOpen(rangeSlug)}>
                    Photos, videos &amp; catalogue <ArrowUpRight size={14} />
                  </button>
                )}
              </div>
            )}
            <p className="ct-count">
              {filtered.length > PAGE && `${((page - 1) * PAGE + 1).toLocaleString('en-IN')}–${Math.min(page * PAGE, filtered.length).toLocaleString('en-IN')} of `}
              {filtered.length.toLocaleString('en-IN')} design{filtered.length === 1 ? '' : 's'}
              {range ? ` in ${range}` : category !== 'All' ? ` in ${category}` : ''}
              {query.trim() ? ` matching “${query.trim()}”` : ''}
            </p>
            {filtered.length ? (
              <div className="ct-grid">
                {filtered.slice((page - 1) * PAGE, page * PAGE).map((i) => (
                  <ProductCard key={i.p.id} product={i.p} brand={i.range} onSelect={onSelectProduct} onEnquire={onEnquire} onAdd={onAddToEnquiry} />
                ))}
              </div>
            ) : (
              <div className="ct-empty">
                <p>No design matches{query.trim() ? ` “${query.trim()}”` : ''}.</p>
                <button type="button" className="sx-pill" onClick={() => { onQuery(''); onCategory('All'); setRange(''); }}>Show everything</button>
              </div>
            )}
            {pages > 1 && (
              <nav className="ct-pager" aria-label="Pages">
                <button type="button" disabled={page === 1} onClick={() => goPage(page - 1)} aria-label="Previous page"><ChevronLeft size={16} /> <span>Previous</span></button>
                <span className="ct-pages">
                  {Array.from({ length: pages }, (_, k) => k + 1)
                    .filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1)
                    .map((n, k, arr) => (
                      <span key={n}>
                        {k > 0 && n - arr[k - 1] > 1 && <em>…</em>}
                        <button type="button" className={n === page ? 'is-on' : ''} aria-current={n === page ? 'page' : undefined} onClick={() => goPage(n)}>{n}</button>
                      </span>
                    ))}
                </span>
                <button type="button" disabled={page === pages} onClick={() => goPage(page + 1)} aria-label="Next page"><span>Next</span> <ChevronRight size={16} /></button>
              </nav>
            )}
          </>
        ) : (
          <>
            <p className="ct-count">{visibleRanges.length} range{visibleRanges.length === 1 ? '' : 's'}{category !== 'All' && category !== OURS ? ` in ${category}` : ''}</p>
            <div className="dc-grid">
              {!lib && !failed && Array.from({ length: 8 }, (_, k) => <div key={k} className="dc-card is-loading" />)}
              {visibleRanges.map((c) => (
                <button key={c.key} type="button" className="dc-card"
                  onClick={() => { if (c.slug) return onOpen(c.slug); if (c.category === category) setRange(c.name); else { nextRange.current = c.name; onCategory(c.category); } setView('designs'); }}>
                  <span className="dc-cover">
                    {c.cover ? <img referrerPolicy="no-referrer" src={sized(c.cover, 720)} alt="" loading="lazy" /> : <span className="dc-cover-none">{c.name}</span>}
                  </span>
                  <span className="dc-meta">
                    <span className="dc-cat">{c.category}</span>
                    <span className="dc-name">{c.name} <ArrowUpRight size={16} /></span>
                    <span className="dc-counts">{c.counts}</span>
                  </span>
                </button>
              ))}
            </div>
          </>
        )}

        <div className="ct-foot">
          <button type="button" onClick={onOpenAdmin} className="ct-admin">Admin portal</button>
        </div>
      </div>

      {current && (
        <CollectionPanel
          key={current.slug}
          collection={current}
          initialQuery=""
          onClose={() => onOpen(null)}
          onSelectProduct={onSelectProduct}
          onEnquire={onEnquire}
          onAddToEnquiry={onAddToEnquiry}
        />
      )}
    </section>
  );
}
