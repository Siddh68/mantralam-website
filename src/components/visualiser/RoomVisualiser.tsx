import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X, Upload, Camera, Wand2, PenLine, Undo2, Eraser, Plus, Download, Share2, Sparkles, Move, RotateCw, Search } from 'lucide-react';
import type { Product } from '../../types';
import { driveImage } from '../../lib/drive';
import { loadLibrary, toProduct } from '../../lib/collections';
import { Renderer, feather, maskQuad, type Pt } from './renderer';
import { analyseRoom, recommend, type Pick, type Swatch } from './recommend';

type Step = 'photo' | 'select' | 'finish';
type Target = 'furniture' | 'wall';
type Model = { state: 'idle' | 'loading' | 'reading' | 'ready' | 'error'; progress?: number; text?: string };

interface Props {
  products: Product[];
  onClose: () => void;
  onEnquire: (p: Product) => void;
  onAddToEnquiry: (p: Product) => void;
}

const MAX = 1600;
const SAMPLE = '1w7KIZXfN3GempYEMtWT2z7SND_G8Z-tF'; // Studio lounge render (Drive)
const swatchUrl = (s: Swatch, w = 800) => (s.src.startsWith('drive:') ? driveImage(s.src.slice(6), w) : s.src.replace(/^\.\//, ''));
const GROUPS: [string, string][] = [['all', 'All'], ['laminate', 'Laminates'], ['panel', 'Louvers & panels'], ['cane', 'Cane']];

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.referrerPolicy = 'no-referrer';
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('Could not open that image'));
    im.src = src;
  });
}

export default function RoomVisualiser({ products, onClose, onEnquire, onAddToEnquiry }: Props) {
  const [step, setStep] = useState<Step>('photo');
  const [target, setTarget] = useState<Target>('furniture');
  const [model, setModel] = useState<Model>({ state: 'idle' });
  const [mode, setMode] = useState<'ai' | 'draw'>('ai');
  const [brush, setBrush] = useState<1 | 0>(1);
  const [points, setPoints] = useState<{ x: number; y: number; label: 0 | 1 }[]>([]);
  const [poly, setPoly] = useState<Pt[]>([]);
  const [mask, setMask] = useState<Uint8Array | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [swatches, setSwatches] = useState<Swatch[]>([]);
  const [picks, setPicks] = useState<Pick[]>([]);
  const [current, setCurrent] = useState<Swatch | null>(null);
  const [tab, setTab] = useState<'picks' | 'browse'>('picks');
  const [group, setGroup] = useState('all');
  const [coll, setColl] = useState('');
  const [q, setQ] = useState('');
  const [quad, setQuad] = useState<Pt[]>([]);
  const [tiles, setTiles] = useState(3);
  const [rotation, setRotation] = useState(0);
  const [lighting, setLighting] = useState(0.85);
  const [before, setBefore] = useState(false);
  const [perspective, setPerspective] = useState(false);
  const [dims, setDims] = useState({ w: 0, h: 0 });
  const [product, setProduct] = useState<Product | null>(null);
  const [swatchVersion, setSwatchVersion] = useState(0);

  const glCanvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<Renderer | null>(null);
  const photo = useRef<{ canvas: HTMLCanvasElement; data: ImageData } | null>(null);
  const worker = useRef<Worker | null>(null);
  const drag = useRef<number | null>(null);

  // lock page scroll, close on Escape
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('.fixed.inset-0.z-50') && onClose();
    window.addEventListener('keydown', esc);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', esc); worker.current?.terminate(); };
  }, [onClose]);

  useEffect(() => { fetch('./data/swatches.json').then((r) => r.json()).then(setSwatches).catch(() => setSwatches([])); }, []);

  // ---------- segmentation worker ----------
  const ensureWorker = useCallback(() => {
    if (worker.current) return worker.current;
    const w = new Worker(new URL('./sam.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'progress') setModel({ state: 'loading', progress: Math.round(m.progress) });
      else if (m.type === 'status') setModel({ state: 'reading', text: m.text });
      else if (m.type === 'ready') setModel({ state: 'ready' });
      else if (m.type === 'mask') { setMask(m.mask); setBusy(false); }
      else if (m.type === 'error') { setModel({ state: 'error', text: m.text }); setBusy(false); }
    };
    w.onerror = () => setModel({ state: 'error', text: 'The selection tool could not start on this device.' });
    worker.current = w;
    return w;
  }, []);

  // ---------- photo ----------
  const openPhoto = async (src: string) => {
    setError('');
    try {
      const im = await loadImage(src);
      const k = Math.min(1, MAX / Math.max(im.naturalWidth, im.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(im.naturalWidth * k);
      c.height = Math.round(im.naturalHeight * k);
      const x = c.getContext('2d', { willReadFrequently: true })!;
      x.drawImage(im, 0, 0, c.width, c.height);
      const data = x.getImageData(0, 0, c.width, c.height);
      photo.current = { canvas: c, data };
      setDims({ w: c.width, h: c.height });
      setPoints([]); setPoly([]); setMask(null); setCurrent(null); setPerspective(false);
      setStep('select');
      if (mode === 'ai') {
        setModel({ state: 'loading', progress: 0 });
        ensureWorker().postMessage({ type: 'embed', data: data.data, width: c.width, height: c.height });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open that image. Try a JPG or PNG.');
    }
  };
  const onFile = (f?: File) => {
    if (!f) return;
    if (!/^image\//.test(f.type) && !/\.(jpe?g|png|webp|heic)$/i.test(f.name)) return setError('Please choose a photo (JPG, PNG or WebP).');
    openPhoto(URL.createObjectURL(f));
  };

  // set up WebGL once the canvas exists
  useEffect(() => {
    if (step === 'photo' || !glCanvas.current || !photo.current) return;
    try {
      if (!renderer.current) renderer.current = new Renderer(glCanvas.current);
      renderer.current.setPhoto(photo.current.canvas);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'This browser cannot draw the preview.');
    }
  }, [step === 'photo', dims]); // eslint-disable-line react-hooks/exhaustive-deps

  // ask the model for a mask whenever the taps change
  useEffect(() => {
    if (mode !== 'ai' || model.state !== 'ready') return;
    if (!points.length) { setMask(null); return; }
    setBusy(true);
    worker.current?.postMessage({ type: 'segment', points });
  }, [points, model.state, mode]);

  // rasterise a hand-drawn outline
  const closePoly = () => {
    if (poly.length < 3 || !photo.current) return;
    const c = document.createElement('canvas');
    c.width = dims.w; c.height = dims.h;
    const x = c.getContext('2d')!;
    x.beginPath();
    poly.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py)));
    x.closePath();
    x.fill();
    const a = x.getImageData(0, 0, dims.w, dims.h).data;
    const m = new Uint8Array(dims.w * dims.h);
    for (let i = 0; i < m.length; i++) m[i] = a[i * 4 + 3] > 127 ? 255 : 0;
    setMask(m);
  };

  // ---------- preview ----------
  const highlight = useRef<HTMLImageElement | null>(null);
  useEffect(() => {
    const r = renderer.current;
    if (!r || !photo.current) return;
    if (step === 'select') {
      r.setMask(mask ? feather(mask, dims.w, dims.h, 1) : new Uint8Array(dims.w * dims.h), photo.current.data);
      const draw = () => r.draw({ quad: [[0, 0], [dims.w, 0], [dims.w, dims.h], [0, dims.h]], tiles: 1, rotation: 0, lighting: 0.6, opacity: 0.55, split: 0 });
      if (!highlight.current) {
        const c = document.createElement('canvas');
        c.width = c.height = 4;
        const x = c.getContext('2d')!;
        x.fillStyle = '#cb3023';
        x.fillRect(0, 0, 4, 4);
        const im = new Image();
        im.onload = () => { highlight.current = im; r.setSwatch(im); draw(); };
        im.src = c.toDataURL();
      } else { r.setSwatch(highlight.current); draw(); }
    }
  }, [mask, step, dims]);

  const redraw = useCallback(() => {
    if (step !== 'finish' || !renderer.current || quad.length !== 4) return;
    renderer.current.draw({ quad, tiles, rotation, lighting, opacity: before ? 0 : 1, split: 0 });
  }, [step, quad, tiles, rotation, lighting, before, swatchVersion]);
  useEffect(redraw, [redraw]);

  const applySwatch = async (s: Swatch) => {
    setCurrent(s);
    setProduct(null);
    try {
      const im = await loadImage(swatchUrl(s));
      renderer.current?.setSwatch(im);
      setSwatchVersion((v) => v + 1);
    } catch { setError('That finish could not load. Try another.'); }
    if (s.id.startsWith('CAT-')) {
      const lib = await loadLibrary();
      const c = lib.find((x) => x.slug === s.collection);
      const cp = c?.products.find((p) => `CAT-${p.collection}-${p.code}`.toUpperCase() === s.id);
      setProduct(c && cp ? toProduct(cp, c) : null);
    } else setProduct(products.find((p) => p.id === s.id) ?? null);
  };

  const pool = useMemo(() => swatches.filter((s) => (target === 'furniture' ? s.group !== 'panel' : true)), [swatches, target]);

  const goFinish = () => {
    if (!mask || !photo.current) return;
    const soft = feather(mask, dims.w, dims.h, 2);
    renderer.current?.setMask(soft, photo.current.data);
    setQuad(maskQuad(mask, dims.w, dims.h));
    const room = analyseRoom(photo.current.data, mask);
    const p = recommend(room, pool.length ? pool : swatches);
    setPicks(p);
    setStep('finish');
    setTab('picks');
    if (p[0]) applySwatch(p[0].swatch);
  };
  // the furniture/wall switch changes which designs are suggested
  useEffect(() => {
    if (step === 'finish' && mask && photo.current) setPicks(recommend(analyseRoom(photo.current.data, mask), pool.length ? pool : swatches));
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  const browse = useMemo(() => {
    const s = q.trim().toLowerCase().replace(/[\s-]/g, '');
    return swatches.filter((x) =>
      (group === 'all' || x.group === group) &&
      (!coll || (x.collection ?? x.category) === coll) &&
      (!s || x.code.toLowerCase().replace(/[\s-]/g, '').includes(s) || x.name.toLowerCase().includes(q.trim().toLowerCase())));
  }, [swatches, group, coll, q]);
  const collections = useMemo(() => {
    const m = new Map<string, string>();
    swatches.filter((x) => group === 'all' || x.group === group).forEach((x) => m.set(x.collection ?? x.category, x.name.split(' ').slice(0, 3).join(' ')));
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [swatches, group]);

  // ---------- pointer on the picture ----------
  const toImage = (e: React.PointerEvent): Pt => {
    const r = glCanvas.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * dims.w, ((e.clientY - r.top) / r.height) * dims.h];
  };
  const onStagePointer = (e: React.PointerEvent) => {
    if (step === 'select') {
      const [x, y] = toImage(e);
      if (mode === 'ai') {
        if (model.state !== 'ready') return;
        setPoints((p) => [...p, { x: x / dims.w, y: y / dims.h, label: brush }]);
      } else setPoly((p) => [...p, [x, y]]);
    }
  };
  const onHandleDown = (i: number) => (e: React.PointerEvent) => { e.stopPropagation(); drag.current = i; (e.target as Element).setPointerCapture(e.pointerId); };
  const onHandleMove = (e: React.PointerEvent) => {
    if (drag.current === null) return;
    const p = toImage(e);
    setQuad((qd) => qd.map((v, i) => (i === drag.current ? p : v)));
  };

  // ---------- save / share ----------
  const exportBlob = () => new Promise<Blob | null>((res) => { redraw(); glCanvas.current?.toBlob(res, 'image/jpeg', 0.9); });
  const save = async () => {
    const b = await exportBlob();
    if (!b) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = `my-room-${current?.code ?? 'finish'}.jpg`;
    a.click();
  };
  const share = async () => {
    const b = await exportBlob();
    if (!b) return;
    const file = new File([b], `my-room-${current?.code ?? 'finish'}.jpg`, { type: 'image/jpeg' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: `${current?.code} in my room`, text: `${current?.code} · ${current?.name} — Mahaveer Decor World` }); } catch { /* cancelled */ }
    } else save();
  };

  const handleR = Math.max(dims.w, dims.h) / 70;

  return (
    <div className="rv" role="dialog" aria-modal="true" aria-label="Try a finish in your room">
      <header className="rv-head">
        <div>
          <span className="rv-kicker">Material Studio · Your room</span>
          <strong className="rv-title">Try it in your room</strong>
        </div>
        <ol className="rv-steps" aria-label="Steps">
          {(['photo', 'select', 'finish'] as Step[]).map((s, i) => (
            <li key={s} className={step === s ? 'is-on' : (['photo', 'select', 'finish'].indexOf(step) > i ? 'is-done' : '')}>
              <span>{i + 1}</span> {s === 'photo' ? 'Photo' : s === 'select' ? 'Select surface' : 'Choose finish'}
            </li>
          ))}
        </ol>
        <button type="button" className="rv-x" onClick={onClose} aria-label="Close"><X size={20} /></button>
      </header>

      {step === 'photo' ? (
        <div className="rv-start">
          <h3 className="rv-h">Show us the room.</h3>
          <p className="rv-p">Take or upload a photo of the wall, wardrobe or kitchen you want to change. Shoot straight on, in good light, with the surface filling most of the frame.</p>
          <div className="rv-start-actions">
            <label className="rv-btn rv-btn--dark">
              <Upload size={16} /> Upload a photo
              <input type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
            </label>
            <label className="rv-btn rv-only-touch">
              <Camera size={16} /> Take a photo
              <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => onFile(e.target.files?.[0])} />
            </label>
            <button type="button" className="rv-btn" onClick={() => openPhoto(driveImage(SAMPLE, 1600))}>Try a sample room</button>
          </div>
          <p className="rv-privacy">Your photo stays on this device. It is not uploaded anywhere.</p>
          {error && <p className="rv-error">{error}</p>}
        </div>
      ) : (
        <div className="rv-body">
          <div className="rv-stage-wrap">
            <div className="rv-stage" style={{ aspectRatio: `${dims.w} / ${dims.h}` }} onPointerDown={onStagePointer} onPointerMove={onHandleMove} onPointerUp={() => (drag.current = null)}>
              <canvas ref={glCanvas} className="rv-canvas" />
              {dims.w > 0 && (
                <svg className="rv-overlay" viewBox={`0 0 ${dims.w} ${dims.h}`} preserveAspectRatio="none">
                  {step === 'select' && mode === 'ai' && points.map((p, i) => (
                    <circle key={i} cx={p.x * dims.w} cy={p.y * dims.h} r={handleR * 0.7} className={p.label ? 'rv-dot' : 'rv-dot rv-dot--neg'} />
                  ))}
                  {step === 'select' && mode === 'draw' && poly.length > 0 && (
                    <>
                      <polyline points={poly.map((p) => p.join(',')).join(' ')} className="rv-poly" />
                      {poly.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={handleR * 0.5} className="rv-dot" />)}
                    </>
                  )}
                  {step === 'finish' && perspective && quad.length === 4 && (
                    <>
                      <polygon points={quad.map((p) => p.join(',')).join(' ')} className="rv-quad" />
                      {quad.map((p, i) => (
                        <circle key={i} cx={p[0]} cy={p[1]} r={handleR} className="rv-handle" onPointerDown={onHandleDown(i)} />
                      ))}
                    </>
                  )}
                </svg>
              )}
              {step === 'select' && mode === 'ai' && model.state !== 'ready' && (
                <div className="rv-wait">
                  {model.state === 'error' ? (
                    <>
                      <p>{model.text || 'The automatic selection is not available here.'}</p>
                      <button type="button" className="rv-btn rv-btn--dark" onClick={() => setMode('draw')}><PenLine size={15} /> Draw the outline instead</button>
                    </>
                  ) : (
                    <>
                      <span className="rv-spinner" />
                      <p>{model.state === 'reading' ? 'Reading your room…' : `Preparing the selection tool${model.progress ? ` · ${model.progress}%` : '…'}`}</p>
                      <small>First time only — about 15 MB. Next time it opens instantly.</small>
                    </>
                  )}
                </div>
              )}
              {busy && <span className="rv-busy">Selecting…</span>}
            </div>
            {step === 'finish' && (
              <button type="button" className="rv-hold" onPointerDown={() => setBefore(true)} onPointerUp={() => setBefore(false)} onPointerLeave={() => setBefore(false)}>
                Hold to see the original
              </button>
            )}
          </div>

          <aside className="rv-panel">
            <div className="rv-target" role="radiogroup" aria-label="What are you changing?">
              {(['furniture', 'wall'] as Target[]).map((t) => (
                <button key={t} type="button" role="radio" aria-checked={target === t} className={target === t ? 'is-on' : ''} onClick={() => setTarget(t)}>
                  {t === 'furniture' ? 'Furniture & cabinets' : 'Wall'}
                </button>
              ))}
            </div>

            {step === 'select' && (
              <>
                <h3 className="rv-h3">Select the surface</h3>
                {mode === 'ai' ? (
                  <p className="rv-p">Tap the {target === 'wall' ? 'wall' : 'cabinet or shutter'} you want to change. Tap again to add more of it, or switch to <em>Remove</em> and tap anything that got included by mistake.</p>
                ) : (
                  <p className="rv-p">Tap around the edge of the surface, corner by corner, then press <em>Finish outline</em>.</p>
                )}
                <div className="rv-tools">
                  {mode === 'ai' ? (
                    <>
                      <button type="button" className={`rv-chip${brush === 1 ? ' is-on' : ''}`} onClick={() => setBrush(1)}><Plus size={14} /> Add</button>
                      <button type="button" className={`rv-chip${brush === 0 ? ' is-on' : ''}`} onClick={() => setBrush(0)}><Eraser size={14} /> Remove</button>
                      <button type="button" className="rv-chip" disabled={!points.length} onClick={() => setPoints((p) => p.slice(0, -1))}><Undo2 size={14} /> Undo</button>
                      <button type="button" className="rv-chip rv-chip--ghost" onClick={() => { setMode('draw'); setMask(null); setPoints([]); }}><PenLine size={14} /> Draw instead</button>
                    </>
                  ) : (
                    <>
                      <button type="button" className="rv-chip" disabled={poly.length < 3} onClick={closePoly}>Finish outline</button>
                      <button type="button" className="rv-chip" disabled={!poly.length} onClick={() => { setPoly((p) => p.slice(0, -1)); setMask(null); }}><Undo2 size={14} /> Undo</button>
                      <button type="button" className="rv-chip rv-chip--ghost" onClick={() => {
                        setMode('ai'); setPoly([]); setMask(null);
                        if (model.state === 'idle' && photo.current) { setModel({ state: 'loading' }); ensureWorker().postMessage({ type: 'embed', data: photo.current.data.data, width: dims.w, height: dims.h }); }
                      }}><Wand2 size={14} /> Tap to select</button>
                    </>
                  )}
                </div>
                <div className="rv-next">
                  <button type="button" className="rv-btn" onClick={() => setStep('photo')}>New photo</button>
                  <button type="button" className="rv-btn rv-btn--dark" disabled={!mask} onClick={goFinish}><Sparkles size={15} /> Show me finishes</button>
                </div>
              </>
            )}

            {step === 'finish' && (
              <>
                {current && (
                  <div className="rv-current">
                    <img src={swatchUrl(current, 200)} alt="" referrerPolicy="no-referrer" />
                    <div>
                      <strong>{current.code}</strong>
                      <span>{current.name}</span>
                    </div>
                  </div>
                )}
                <div className="rv-cta">
                  <button type="button" className="rv-btn rv-btn--dark" disabled={!product} onClick={() => product && onEnquire(product)}>Request price</button>
                  <button type="button" className="rv-btn" disabled={!product} onClick={() => product && onAddToEnquiry(product)}><Plus size={15} /> Enquiry list</button>
                  <button type="button" className="rv-btn rv-btn--icon" onClick={save} aria-label="Save picture"><Download size={16} /></button>
                  <button type="button" className="rv-btn rv-btn--icon" onClick={share} aria-label="Share picture"><Share2 size={16} /></button>
                </div>

                <div className="rv-adjust">
                  <label>Pattern size<input type="range" min={0.6} max={12} step={0.1} value={13 - tiles} onChange={(e) => setTiles(13 - Number(e.target.value))} /></label>
                  <label>Light &amp; shadow<input type="range" min={0} max={1} step={0.05} value={lighting} onChange={(e) => setLighting(Number(e.target.value))} /></label>
                  <div className="rv-adjust-row">
                    <button type="button" className="rv-chip" onClick={() => setRotation((r) => (r + 90) % 360)}><RotateCw size={14} /> Rotate grain</button>
                    <button type="button" className={`rv-chip${perspective ? ' is-on' : ''}`} onClick={() => setPerspective((v) => !v)}><Move size={14} /> {perspective ? 'Done' : 'Fix perspective'}</button>
                    <button type="button" className="rv-chip rv-chip--ghost" onClick={() => setStep('select')}>Change selection</button>
                  </div>
                  {perspective && <p className="rv-tip">Drag the four corners onto the corners of the surface so the grain follows its angle.</p>}
                </div>

                <div className="rv-tabs">
                  <button type="button" className={tab === 'picks' ? 'is-on' : ''} onClick={() => setTab('picks')}><Sparkles size={14} /> Suggested for this room</button>
                  <button type="button" className={tab === 'browse' ? 'is-on' : ''} onClick={() => setTab('browse')}>Browse all</button>
                </div>

                {tab === 'picks' ? (
                  <>
                    <p className="rv-note">Chosen by comparing colour and light in your photo with each design. A starting point, not a rule.</p>
                    <ul className="rv-picks">
                      {picks.map((p) => (
                        <li key={p.swatch.id}>
                          <button type="button" className={current?.id === p.swatch.id ? 'is-on' : ''} onClick={() => applySwatch(p.swatch)}>
                            <img src={swatchUrl(p.swatch, 200)} alt="" loading="lazy" referrerPolicy="no-referrer" />
                            <span><strong>{p.swatch.code}</strong><small>{p.swatch.name}</small><em>{p.reason}</em></span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <>
                    <div className="rv-filter">
                      {GROUPS.map(([id, label]) => (
                        <button key={id} type="button" className={`rv-chip${group === id ? ' is-on' : ''}`} onClick={() => { setGroup(id); setColl(''); }}>{label}</button>
                      ))}
                    </div>
                    <div className="rv-filter">
                      <select value={coll} onChange={(e) => setColl(e.target.value)} aria-label="Collection">
                        <option value="">All collections</option>
                        {collections.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                      </select>
                      <label className="rv-search"><Search size={14} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Design code" /></label>
                    </div>
                    <ul className="rv-grid">
                      {browse.slice(0, 120).map((s) => (
                        <li key={s.id}>
                          <button type="button" className={current?.id === s.id ? 'is-on' : ''} onClick={() => applySwatch(s)} title={`${s.code} · ${s.name}`}>
                            <img src={swatchUrl(s, 200)} alt={s.code} loading="lazy" referrerPolicy="no-referrer" />
                            <span>{s.code}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                    {!browse.length && <p className="rv-note">No design matches.</p>}
                  </>
                )}
                <p className="rv-disclaimer">A preview to help you choose — real colour and texture vary with light and screen. Please see the physical sample before ordering.</p>
              </>
            )}
            {error && <p className="rv-error">{error}</p>}
          </aside>
        </div>
      )}
    </div>
  );
}
