import { useEffect, useRef, useState } from 'react';
import { HERO_CHAPTERS, type HeroChapter } from './heroChapters';
import { getDeviceProfile } from '../../lib/device';
import type { SurfaceScene } from '../../three/SurfaceScene';

const CHAPTER_RANGES = [0, 0.13, 0.35, 0.53, 0.73, 0.87, 1.0001];
const POSTER = (id: string) => `${import.meta.env.BASE_URL}posters/${id}.webp`;

interface Props {
  onShowProduct: (productId: string) => void;
  onShowCollection: (slug: string) => void;
  onOpenStudio: () => void;
}

export function CinematicHero({ onShowProduct, onShowCollection, onOpenStudio }: Props) {
  const [profile] = useState(getDeviceProfile);
  if (profile.tier === 'static') return <StaticHero onShowProduct={onShowProduct} onShowCollection={onShowCollection} onOpenStudio={onOpenStudio} />;
  return <ScrollHero tier={profile.tier === 'high' ? 'high' : 'mid'} touch={profile.touch} onShowProduct={onShowProduct} onShowCollection={onShowCollection} onOpenStudio={onOpenStudio} />;
}

function ScrollHero({ tier, touch, onShowProduct, onShowCollection, onOpenStudio }: Props & { tier: 'high' | 'mid'; touch: boolean }) {
  const trackRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<SurfaceScene | null>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const [chapter, setChapter] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  // progress from the pinned track
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let last = -1;
    const read = () => {
      const r = track.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      const p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0;
      sceneRef.current?.setProgress(p);
      if (railRef.current) railRef.current.style.transform = `scaleX(${p})`;
      let c = 0;
      while (c < CHAPTER_RANGES.length - 2 && p >= CHAPTER_RANGES[c + 1]) c++;
      if (c !== last) {
        last = c;
        setChapter(c);
      }
    };
    read();
    window.addEventListener('scroll', read, { passive: true });
    window.addEventListener('resize', read);
    return () => {
      window.removeEventListener('scroll', read);
      window.removeEventListener('resize', read);
    };
  }, []);

  // deferred 3D initialisation: the page paints first, WebGL loads in its own chunk
  useEffect(() => {
    let disposed = false;
    let scene: SurfaceScene | null = null;
    let io: IntersectionObserver | null = null;
    let ro: ResizeObserver | null = null;
    const onVis = () => (document.hidden ? scene?.pause() : scene?.resume());
    const onPointer = (e: PointerEvent) => scene?.setPointer((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));

    const start = async () => {
      try {
        const mod = await import('../../three/SurfaceScene');
        if (disposed || !canvasRef.current) return;
        scene = new mod.SurfaceScene(canvasRef.current, { tier, mode: 'hero', onFirstFrame: () => setReady(true) });
        sceneRef.current = scene;
        (window as unknown as { __surface?: SurfaceScene }).__surface = scene;
        const r = trackRef.current!.getBoundingClientRect();
        const total = r.height - innerHeight;
        scene.snapTo(total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0);
        io = new IntersectionObserver(([e]) => (e.isIntersecting && !document.hidden ? scene?.resume() : scene?.pause()), { rootMargin: '100px' });
        io.observe(trackRef.current!);
        ro = new ResizeObserver(() => scene?.resize());
        ro.observe(canvasRef.current);
        document.addEventListener('visibilitychange', onVis);
        if (!touch) window.addEventListener('pointermove', onPointer, { passive: true });
      } catch (err) {
        console.warn('[hero] 3D unavailable, showing photographs instead', err);
        setFailed(true);
      }
    };
    const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: object) => number }).requestIdleCallback;
    const handle = idle ? idle(start, { timeout: 900 }) : window.setTimeout(start, 200);

    return () => {
      disposed = true;
      if (!idle) clearTimeout(handle);
      io?.disconnect();
      ro?.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pointermove', onPointer);
      scene?.dispose();
      sceneRef.current = null;
    };
  }, [tier, touch]);

  const jumpTo = (i: number) => {
    const track = trackRef.current;
    if (!track) return;
    const total = track.offsetHeight - innerHeight;
    const mid = i === 0 ? 0 : (CHAPTER_RANGES[i] + Math.min(1, CHAPTER_RANGES[i + 1])) / 2;
    window.scrollTo({ top: track.offsetTop + total * (i === HERO_CHAPTERS.length - 1 ? 1 : mid), behavior: 'smooth' });
  };

  const skip = () => document.getElementById('collections')?.scrollIntoView({ behavior: 'smooth' });
  const dark = chapter === 3;
  useEffect(() => {
    document.documentElement.toggleAttribute('data-hero-dusk', dark);
    return () => document.documentElement.removeAttribute('data-hero-dusk');
  }, [dark]);

  return (
    <section ref={trackRef} className={`hero-track ${dark ? 'is-dusk' : ''}`} aria-label="Surface study: one wall finished with Mantra Lam materials">
      <div className="hero-stage">
        <img className={`hero-poster ${ready && !failed ? 'is-hidden' : ''}`} src={POSTER(failed ? 'finale' : 'intro')} alt="" aria-hidden="true" fetchPriority="high" />
        <canvas ref={canvasRef} className={`hero-canvas ${ready && !failed ? 'is-ready' : ''}`} aria-hidden="true" />
        <div className="hero-vignette" aria-hidden="true" />

        <div className="hero-copy-wrap">
          {HERO_CHAPTERS.map((c, i) => (
            <ChapterCopy key={c.id} c={c} active={i === chapter} onShowProduct={onShowProduct} onShowCollection={onShowCollection} onOpenStudio={onOpenStudio} onSkip={skip} />
          ))}
        </div>

        <nav className="hero-index" aria-label="Surface study chapters">
          {HERO_CHAPTERS.map((c, i) => (
            <button key={c.id} type="button" className={i === chapter ? 'is-active' : ''} onClick={() => jumpTo(i)} aria-current={i === chapter}>
              <span className="hero-index-num">{c.index}</span>
              <span className="hero-index-label">{c.id === 'intro' ? 'Bare wall' : c.id === 'finale' ? 'Together' : c.kicker.split(' ')[0].replace('&', '')}</span>
            </button>
          ))}
        </nav>

        <div className="hero-foot">
          <div className="hero-rail" aria-hidden="true">
            <div ref={railRef} className="hero-rail-fill" />
          </div>
          <p className="hero-disclaimer">3D illustration. Surfaces use product photography; real colour and texture vary with light and batch.</p>
          <button type="button" className="hero-skip" onClick={skip}>
            Skip to collections <span aria-hidden="true">↓</span>
          </button>
        </div>
      </div>
    </section>
  );
}

function ChapterCopy({ c, active, onShowProduct, onShowCollection, onOpenStudio, onSkip }: { c: HeroChapter; active: boolean; onShowProduct: Props['onShowProduct']; onShowCollection: Props['onShowCollection']; onOpenStudio: () => void; onSkip: () => void }) {
  const Heading = c.id === 'intro' ? 'h1' : 'h2';
  return (
    <div className={`hero-copy ${active ? 'is-active' : ''} hero-copy--${c.id}`} aria-hidden={!active}>
      <p className="hero-kicker">
        <span className="hero-kicker-num">{c.index}</span>
        {c.kicker}
      </p>
      <Heading className="hero-title">
        {c.title.map((line, i) => (
          <span className="line" key={i}>
            <span style={{ transitionDelay: `${active ? 120 + i * 90 : 0}ms` }}>{line}</span>
          </span>
        ))}
      </Heading>
      <p className="hero-body">{c.body}</p>
      {c.shown && (
        <button
          type="button"
          tabIndex={active ? 0 : -1}
          className="hero-shown"
          onClick={() => (c.shown?.productId ? onShowProduct(c.shown.productId) : c.shown?.collection && onShowCollection(c.shown.collection))}
        >
          <span className="hero-shown-label">Shown</span> {c.shown.label} <span aria-hidden="true">→</span>
        </button>
      )}
      {c.id === 'finale' && (
        <div className="hero-ctas">
          <button type="button" className="btn btn--light" tabIndex={active ? 0 : -1} onClick={onSkip}>
            Explore collections
          </button>
          <button type="button" className="btn btn--ghost-light" tabIndex={active ? 0 : -1} onClick={onOpenStudio}>
            Try the Material Studio
          </button>
        </div>
      )}
    </div>
  );
}

/** Reduced-motion / low-power alternative: the same story as still frames, normal scrolling. */
function StaticHero({ onShowProduct, onShowCollection, onOpenStudio }: Props) {
  const intro = HERO_CHAPTERS[0];
  return (
    <section className="hero-static" aria-label="Mantra Lam surfaces">
      <div className="hero-static-lead">
        <img src={POSTER('finale')} alt="Illustration of a wall finished with louvers, laminate, a backlit alabaster panel and cane wardrobe doors" fetchPriority="high" />
        <div className="hero-static-copy">
          <p className="hero-kicker">{intro.kicker}</p>
          <h1 className="hero-title is-static">
            {intro.title.map((l) => (
              <span className="line" key={l}>
                <span>{l}</span>
              </span>
            ))}
          </h1>
          <div className="hero-ctas">
            <a className="btn btn--light" href="#collections">
              Explore collections
            </a>
            <button type="button" className="btn btn--ghost-light" onClick={onOpenStudio}>
              Try the Material Studio
            </button>
          </div>
        </div>
      </div>
      <ol className="hero-static-list">
        {HERO_CHAPTERS.slice(1, 5).map((c) => (
          <li key={c.id}>
            <img src={POSTER(c.id)} alt="" loading="lazy" />
            <div>
              <p className="hero-kicker">
                <span className="hero-kicker-num">{c.index}</span>
                {c.kicker}
              </p>
              <h2>{c.title.join(' ')}</h2>
              <p>{c.body}</p>
              {c.shown && (
                <button type="button" className="hero-shown is-dark" onClick={() => (c.shown?.productId ? onShowProduct(c.shown.productId) : c.shown?.collection && onShowCollection(c.shown.collection))}>
                  <span className="hero-shown-label">Shown</span> {c.shown.label} →
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
