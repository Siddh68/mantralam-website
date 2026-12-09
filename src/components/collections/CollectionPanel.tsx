import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, FileText, Play, Download, Eye, Plus, Search } from 'lucide-react';
import type { Product } from '../../types';
import { type Collection, productImage, toProduct } from '../../lib/collections';
import { driveImage, driveOriginal, drivePreview, driveDownload, driveThumb } from '../../lib/drive';
import { Lightbox, type LightboxItem } from './Lightbox';

type Tab = 'designs' | 'photos' | 'videos' | 'catalogues';
const PAGE = 48;

interface Props {
  collection: Collection;
  onClose: () => void;
  onSelectProduct: (p: Product) => void;
  onEnquire: (p: Product) => void;
  onAddToEnquiry: (p: Product) => void;
  /** design-code search carried over from the collections search box */
  initialQuery?: string;
}

export function CollectionPanel({ collection: c, initialQuery = '', onClose, onSelectProduct, onEnquire, onAddToEnquiry }: Props) {
  const tabs = useMemo(
    () =>
      ([
        ['designs', 'Designs', c.products.length],
        ['photos', 'Photos', c.images.length],
        ['videos', 'Videos', c.videos.length],
        ['catalogues', 'Catalogues', c.pdfs.length],
      ] as const).filter(([, , n]) => n > 0),
    [c],
  );
  const [tab, setTab] = useState<Tab>(tabs[0]?.[0] ?? 'photos');
  const [shown, setShown] = useState(PAGE);
  const [q, setQ] = useState(initialQuery);
  const [view, setView] = useState<number | null>(null);

  useEffect(() => { setShown(PAGE); setView(null); }, [tab]);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const esc = (e: KeyboardEvent) => {
      // a detail / enquiry modal opened from this page sits above it (z-50) and closes first
      if (e.key === 'Escape' && view === null && !document.querySelector('.fixed.inset-0.z-50')) onClose();
    };
    window.addEventListener('keydown', esc);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', esc); };
  }, [onClose, view]);

  const designs = useMemo(() => {
    const s = q.trim().toLowerCase().replace(/[\s-]/g, '');
    return s ? c.products.filter((p) => p.code.toLowerCase().replace(/[\s-]/g, '').includes(s)) : c.products;
  }, [c.products, q]);

  const viewer: LightboxItem[] = useMemo(() => {
    if (tab === 'photos') return c.images.map((m) => ({ kind: 'image', src: driveImage(m.id, 2400), title: c.name, caption: m.code ? `Design ${m.code}` : undefined, original: driveOriginal(m.id) }));
    if (tab === 'videos') return c.videos.map((m) => ({ kind: 'video', src: drivePreview(m.id), title: c.name, caption: m.name.replace(/\.[a-z0-9]+$/i, '') }));
    if (tab === 'catalogues') return c.pdfs.map((p) => ({ kind: 'pdf', src: drivePreview(p.id), title: p.name.replace(/\.pdf$/i, ''), caption: c.name }));
    return designs.filter((p) => p.image).map((p) => ({
      kind: 'image', src: productImage(p, 2400), title: `${p.code} · ${c.name}`,
      caption: p.image?.excerpt ? 'Catalogue page excerpt' : undefined,
      original: p.image?.drive ? driveOriginal(p.image.drive) : undefined,
    }));
  }, [tab, c, designs]);

  const designsWithImage = useMemo(() => designs.filter((p) => p.image), [designs]);

  return (
    <div className="cp" role="dialog" aria-modal="true" aria-label={c.name}>
      <header className="cp-head">
        <button type="button" className="cp-back" onClick={onClose}>
          <ArrowLeft size={18} /> <span>All collections</span>
        </button>
        <div className="cp-heading">
          <span className="cp-kicker">{c.category}</span>
          <h2 className="cp-title">{c.name}</h2>
          {c.review && <span className="cp-flag">Details being confirmed with the manufacturer</span>}
        </div>
        <nav className="cp-tabs" aria-label="Collection media">
          {tabs.map(([id, label, n]) => (
            <button key={id} type="button" className={tab === id ? 'is-on' : ''} onClick={() => setTab(id)}>
              {label} <span>{n}</span>
            </button>
          ))}
        </nav>
      </header>

      <div className="cp-body">
        {tab === 'designs' && (
          <>
            <div className="cp-tools">
              <label className="cp-search">
                <Search size={15} />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a design code" />
              </label>
              <p className="cp-hint">
                Designs listed in the manufacturer's catalogue. Price, stock and sizes on request.
              </p>
            </div>
            <div className="cp-grid cp-grid--designs">
              {designs.slice(0, shown).map((p) => {
                const prod = toProduct(p, c);
                const img = productImage(p, 640);
                const vIdx = designsWithImage.indexOf(p);
                return (
                  <article key={p.code} className="dz">
                    <button type="button" className="dz-img" onClick={() => (img ? setView(vIdx) : onSelectProduct(prod))} aria-label={`View ${p.code}`}>
                      {img ? <img referrerPolicy="no-referrer" src={img} alt={`${c.name} ${p.code}`} loading="lazy" /> : <span className="dz-none">Swatch in catalogue</span>}
                      {p.image?.excerpt && <span className="dz-tag">Catalogue excerpt</span>}
                    </button>
                    <div className="dz-meta">
                      <strong>{p.code}</strong>
                      {(p.size || p.finish || p.colour) && <span>{[p.colour, p.finish, p.size].filter(Boolean).join(' · ')}</span>}
                      {p.verify && <em title={p.verify}>Code to be confirmed</em>}
                    </div>
                    <div className="dz-actions">
                      <button type="button" onClick={() => onSelectProduct(prod)}>Details</button>
                      <button type="button" onClick={() => onEnquire(prod)}>Request price</button>
                      <button type="button" onClick={() => onAddToEnquiry(prod)} aria-label={`Add ${p.code} to enquiry`} title="Add to enquiry list"><Plus size={15} /></button>
                    </div>
                  </article>
                );
              })}
            </div>
            {!designs.length && <p className="cp-empty">No design code matches “{q}”.</p>}
          </>
        )}

        {tab === 'photos' && (
          <div className="cp-grid cp-grid--photos">
            {c.images.slice(0, shown).map((m, i) => (
              <button key={m.id} type="button" className="ph" onClick={() => setView(i)} aria-label={`Open photo ${i + 1}`}>
                <img referrerPolicy="no-referrer" src={driveImage(m.id, 640)} alt={m.code ? `${c.name} ${m.code}` : c.name} loading="lazy" />
                {m.code && <span>{m.code}</span>}
              </button>
            ))}
          </div>
        )}

        {tab === 'videos' && (
          <div className="cp-grid cp-grid--videos">
            {c.videos.slice(0, shown).map((m, i) => (
              <button key={m.id} type="button" className="vd" onClick={() => setView(i)}>
                <span className="vd-thumb">
                  <img referrerPolicy="no-referrer" src={driveThumb(m.id, 640)} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
                  <span className="vd-play"><Play size={22} /></span>
                </span>
                <span className="vd-name">{m.name.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ')}</span>
              </button>
            ))}
          </div>
        )}

        {tab === 'catalogues' && (
          <ul className="cp-pdfs">
            {c.pdfs.map((p, i) => (
              <li key={p.id}>
                <FileText size={22} />
                <span className="cp-pdf-name">{p.name.replace(/\.pdf$/i, '').replace(/[_]+/g, ' ')}</span>
                <button type="button" onClick={() => setView(i)}><Eye size={15} /> View</button>
                <a href={driveDownload(p.id)} target="_blank" rel="noreferrer"><Download size={15} /> Download</a>
              </li>
            ))}
          </ul>
        )}

        {((tab === 'designs' && designs.length > shown) ||
          (tab === 'photos' && c.images.length > shown) ||
          (tab === 'videos' && c.videos.length > shown)) && (
          <button type="button" className="cp-more" onClick={() => setShown((n) => n + PAGE)}>Show more</button>
        )}

        <p className="cp-foot">
          Photos, videos and catalogues are the manufacturers' own material. Colours on screen vary — please see a physical sample before ordering.
        </p>
      </div>

      <Lightbox items={viewer} index={view} onIndex={setView} />
    </div>
  );
}
