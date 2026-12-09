import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Columns2, Plus, Camera } from 'lucide-react';

// the visualiser (and its in-browser AI model) loads only when someone opens it
const RoomVisualiser = lazy(() => import('../visualiser/RoomVisualiser'));
import type { Product } from '../../types';
import { driveImage, driveOriginal } from '../../lib/drive';
import { type Collection, loadLibrary, toProduct } from '../../lib/collections';
import { STUDIO_ROOMS, type StudioFinish } from './studioRooms';

interface Props {
  products: Product[];
  onOpenCollection: (slug: string) => void;
  onEnquire: (p: Product) => void;
  onAddToEnquiry: (p: Product) => void;
}

const SRC = (id: string, w: number) => driveImage(id, w);
const norm = (c: string) => c.replace(/\D/g, '');

/** "One room, every finish": the manufacturers' renders of the same room, swapped in place. */
export function MaterialStudio({ products, onOpenCollection, onEnquire, onAddToEnquiry }: Props) {
  const [roomIdx, setRoomIdx] = useState(0);
  const [finishIdx, setFinishIdx] = useState(0);
  const [seen, setSeen] = useState<Set<string>>(() => new Set([STUDIO_ROOMS[0].finishes[0].id]));
  const [compare, setCompare] = useState<number | null>(null);
  const [split, setSplit] = useState(50);
  const [library, setLibrary] = useState<Collection[] | null>(null);
  const [ownRoom, setOwnRoom] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const room = STUDIO_ROOMS[roomIdx];
  const finish = room.finishes[finishIdx];

  useEffect(() => { loadLibrary().then(setLibrary, () => setLibrary([])); }, []);

  const pick = (i: number) => {
    if (i === finishIdx) return;
    setSeen((s) => new Set(s).add(room.finishes[i].id));
    if (compare !== null) setCompare(finishIdx);
    setFinishIdx(i);
  };
  const pickRoom = (i: number) => {
    setRoomIdx(i);
    setFinishIdx(0);
    setCompare(null);
    setSeen((s) => new Set(s).add(STUDIO_ROOMS[i].finishes[0].id));
  };
  const toggleCompare = () => {
    if (compare !== null) return setCompare(null);
    const other = (finishIdx + 1) % room.finishes.length;
    setSeen((s) => new Set(s).add(room.finishes[other].id));
    setCompare(other);
    setSplit(50);
  };

  // preload the next finish so the swap is instant
  useEffect(() => {
    const next = room.finishes[(finishIdx + 1) % room.finishes.length];
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.src = SRC(next.id, 1600);
  }, [room, finishIdx]);

  const collectionOf = (f: StudioFinish) => library?.find((c) => c.slug === f.collection);
  const productOf = (f: StudioFinish): Product | null => {
    const c = collectionOf(f);
    if (!c) return null;
    const listed = c.products.find((p) => norm(p.code) === norm(f.code));
    if (listed) return toProduct(listed, c);
    return {
      ...toProduct({ code: f.code, collection: c.slug, collectionName: c.name, category: c.category, sources: [{ pdf: '', page: 0, via: 'text' }] }, c),
      description: `Design ${f.code} from ${c.name}, shown in the manufacturer's room render. Ask us for sizes, thickness, stock and price.`,
      primary_image: SRC(f.id, 1600),
      source_listing_url: driveOriginal(f.id),
    };
  };
  const current = useMemo(() => ({ c: collectionOf(finish), p: productOf(finish) }), [finish, library]); // eslint-disable-line react-hooks/exhaustive-deps

  const moveSplit = (clientX: number) => {
    const r = stage.current?.getBoundingClientRect();
    if (r) setSplit(Math.min(98, Math.max(2, ((clientX - r.left) / r.width) * 100)));
  };

  const compareFinish = compare !== null ? room.finishes[compare] : null;

  return (
    <section id="studio" className="ms">
      <div className="ms-wrap">
        <header className="ms-head">
          <div>
            <span className="ms-kicker">Material Studio</span>
            <h2 className="section-title">One room.<br />Every finish.</h2>
          </div>
          <p className="ms-lede">
            The same room, photographed by the manufacturers in each of their finishes. Change the wall, compare two side by side, and add the one you like to your enquiry.
          </p>
        </header>

        <button type="button" className="ms-own" onClick={() => setOwnRoom(true)}>
          <span className="ms-own-icon"><Camera size={20} /></span>
          <span className="ms-own-text">
            <strong>Try it in your own room</strong>
            <span>Upload a photo of your wall or wardrobe, tap the surface, and see our laminates on it — with suggestions picked for your room.</span>
          </span>
          <ArrowUpRight size={18} />
        </button>

        <div className="ms-rooms" role="tablist" aria-label="Room">
          {STUDIO_ROOMS.map((r, i) => (
            <button key={r.slug} type="button" role="tab" aria-selected={i === roomIdx} className={i === roomIdx ? 'is-on' : ''} onClick={() => pickRoom(i)}>
              {r.name} <span>{r.finishes.length}</span>
            </button>
          ))}
        </div>

        <div className="ms-grid">
          <div
            ref={stage}
            className={`ms-stage${compareFinish ? ' is-compare' : ''}`}
            style={{ aspectRatio: room.ratio }}
            onPointerDown={(e) => { if (compareFinish) { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); moveSplit(e.clientX); } }}
            onPointerMove={(e) => dragging.current && moveSplit(e.clientX)}
            onPointerUp={() => (dragging.current = false)}
            onPointerCancel={() => (dragging.current = false)}
          >
            {room.finishes.map((f, i) =>
              seen.has(f.id) ? (
                <img
                  key={f.id}
                  src={SRC(f.id, 1600)}
                  srcSet={`${SRC(f.id, 1000)} 1000w, ${SRC(f.id, 1600)} 1600w, ${SRC(f.id, 2400)} 2400w`}
                  sizes="(min-width: 1024px) 66vw, 100vw"
                  alt={i === finishIdx ? `${room.name} with ${f.code} on the wall` : ''}
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className={`ms-shot${i === finishIdx ? ' is-on' : ''}`}
                />
              ) : null,
            )}
            {compareFinish && (
              <>
                <img
                  key={`cmp-${compareFinish.id}`}
                  src={SRC(compareFinish.id, 1600)}
                  alt={`${room.name} with ${compareFinish.code}`}
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className="ms-shot is-on ms-shot--cmp"
                  style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
                />
                <div className="ms-handle" style={{ left: `${split}%` }} aria-hidden="true"><span /></div>
                <span className="ms-tag ms-tag--l">{compareFinish.code}</span>
                <span className="ms-tag ms-tag--r">{finish.code}</span>
                <input
                  className="ms-range"
                  type="range"
                  min={2}
                  max={98}
                  value={Math.round(split)}
                  onChange={(e) => setSplit(Number(e.target.value))}
                  aria-label={`Compare ${compareFinish.code} with ${finish.code}`}
                />
              </>
            )}
          </div>

          <aside className="ms-panel">
            <span className="ms-kicker">{current.c?.category ?? 'Finish'}</span>
            <h3 className="ms-code">{finish.code}</h3>
            <button type="button" className="ms-coll" onClick={() => onOpenCollection(finish.collection)}>
              {current.c?.name ?? finish.collection} <ArrowUpRight size={15} />
            </button>

            <div className="ms-swatches" role="listbox" aria-label="Finishes">
              {room.finishes.map((f, i) => (
                <button
                  key={f.id}
                  type="button"
                  role="option"
                  aria-selected={i === finishIdx}
                  className={`ms-sw${i === finishIdx ? ' is-on' : ''}${i === compare ? ' is-cmp' : ''}`}
                  onClick={() => pick(i)}
                  onMouseEnter={() => { const im = new Image(); im.referrerPolicy = 'no-referrer'; im.src = SRC(f.id, 1600); }}
                  title={f.code}
                >
                  <img src={SRC(f.id, 240)} alt="" referrerPolicy="no-referrer" loading="lazy" />
                  <span>{f.code}</span>
                </button>
              ))}
            </div>

            <div className="ms-actions">
              <button type="button" className="ms-btn ms-btn--dark" disabled={!current.p} onClick={() => current.p && onEnquire(current.p)}>Request price</button>
              <button type="button" className="ms-btn" disabled={!current.p} onClick={() => current.p && onAddToEnquiry(current.p)}><Plus size={15} /> Add to enquiry</button>
              {room.finishes.length > 1 && (
                <button type="button" className={`ms-btn${compareFinish ? ' is-on' : ''}`} onClick={toggleCompare} aria-pressed={!!compareFinish}>
                  <Columns2 size={15} /> {compareFinish ? 'Stop comparing' : 'Compare two'}
                </button>
              )}
            </div>
            {compareFinish && <p className="ms-tip">Drag across the picture. Pick another finish to compare it with {compareFinish.code}.</p>}
            <p className="ms-note">Manufacturer renders, shown as supplied. Colours vary with screen and light — please see a physical sample before ordering.</p>
          </aside>
        </div>
      </div>
      {ownRoom && (
        <Suspense fallback={<div className="rv rv--loading"><span className="rv-spinner" /></div>}>
          <RoomVisualiser products={products} onClose={() => setOwnRoom(false)} onEnquire={onEnquire} onAddToEnquiry={onAddToEnquiry} />
        </Suspense>
      )}
    </section>
  );
}
