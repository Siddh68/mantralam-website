import { useEffect, useRef, useState } from 'react';
import { HERO_SCENES, type HeroScene } from './heroScenes';

const SRC = (img: string, w: 1280 | 2400) => `${import.meta.env.BASE_URL}hero/${img}-${w}.webp`;
const N = HERO_SCENES.length;
/** share of each scene's scroll segment spent dissolving into the next one */
const FADE = 0.38;

interface Props {
  onShowCollection: (slug: string) => void;
  onOpenStudio: () => void;
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

export function PhotoHero(props: Props) {
  const [reduced] = useState(() => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  return reduced ? <StillHero {...props} /> : <FilmHero {...props} />;
}

/**
 * Scroll-scrubbed photo film. The page scroll is the playhead: each scene is a
 * slow camera move (push-in + drift) and dissolves into the next. A damped
 * follower smooths wheel/touch steps so it plays like footage, and all per-frame
 * work is transforms/opacity on composited layers — no React renders per frame.
 */
function FilmHero({ onShowCollection, onOpenStudio }: Props) {
  const trackRef = useRef<HTMLElement>(null);
  const layerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const railRef = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState(0);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let target = 0;
    let current = -1;
    let raf = 0;
    let lastT = 0;
    let lastScene = -1;
    let visible = true;

    const readTarget = () => {
      const r = track.getBoundingClientRect();
      const total = r.height - innerHeight;
      target = total > 0 ? clamp(-r.top / total) : 0;
    };

    const paint = (p: number) => {
      // playhead in scene units: scene i owns [i, i+1); the last one holds at the end
      const x = p * (N - 1 + 0.6);
      for (let i = 0; i < N; i++) {
        const el = layerRefs.current[i];
        if (!el) continue;
        const s = HERO_SCENES[i];
        const fadeIn = i === 0 ? 1 : smooth(clamp((x - (i - FADE)) / FADE));
        const life = clamp((x - (i - FADE)) / (1 + FADE)); // 0 → 1 across the time it is on screen
        const on = fadeIn > 0 && x < i + 1 + FADE;
        el.style.visibility = on ? 'visible' : 'hidden';
        if (!on) continue;
        const scale = s.zoom - (s.zoom - 1) * life;
        const tx = s.pan * (1 - life) * 3;
        el.style.opacity = String(fadeIn);
        el.style.transform = `translate3d(${tx}%,0,0) scale(${scale})`;
      }
      if (railRef.current) railRef.current.style.transform = `scaleX(${p})`;
      const idx = Math.min(N - 1, Math.max(0, Math.round(x - 0.15)));
      if (idx !== lastScene) {
        lastScene = idx;
        setScene(idx);
      }
    };

    const tick = (t: number) => {
      const dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 1 / 60;
      lastT = t;
      current = current < 0 ? target : current + (target - current) * (1 - Math.exp(-dt * 9));
      if (Math.abs(target - current) < 0.00005) current = target;
      paint(current);
      raf = current !== target && visible ? requestAnimationFrame(tick) : 0;
      if (!raf) lastT = 0;
    };
    const kick = () => {
      readTarget();
      if (!raf && visible) raf = requestAnimationFrame(tick);
    };

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) kick();
    });
    io.observe(track);
    readTarget();
    current = target;
    paint(current);
    addEventListener('scroll', kick, { passive: true });
    addEventListener('resize', kick);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      removeEventListener('scroll', kick);
      removeEventListener('resize', kick);
    };
  }, []);

  // light text + light navbar while the film is under it
  useEffect(() => {
    document.documentElement.setAttribute('data-hero-dusk', '');
    return () => document.documentElement.removeAttribute('data-hero-dusk');
  }, []);

  const jumpTo = (i: number) => {
    const track = trackRef.current;
    if (!track) return;
    const total = track.offsetHeight - innerHeight;
    const p = i === N - 1 ? 1 : (i + 0.25) / (N - 1 + 0.6);
    scrollTo({ top: track.offsetTop + total * p, behavior: 'smooth' });
  };
  const skip = () => document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth' });

  return (
    <section ref={trackRef} className="film-track" style={{ height: `${N * 92 + 60}vh` }} aria-label="Rooms finished with Mantra Lam and Mystic surfaces">
      <div className="film-stage">
        {HERO_SCENES.map((s, i) => (
          <div key={s.id} ref={(el) => { layerRefs.current[i] = el; }} className="film-layer" style={{ zIndex: i + 1 }}>
            <img
              src={SRC(s.img, 1280)}
              srcSet={`${SRC(s.img, 1280)} 1280w, ${SRC(s.img, 2400)} 2400w`}
              sizes="100vw"
              alt={i === scene ? `${s.kicker}: ${s.shown?.label ?? ''}` : ''}
              style={{ objectPosition: `${s.focus}% 50%` }}
              decoding="async"
              fetchPriority={i === 0 ? 'high' : 'low'}
              draggable={false}
            />
          </div>
        ))}
        <div className="film-scrim" aria-hidden="true" />

        <div className="film-copy-wrap">
          {HERO_SCENES.map((s, i) => (
            <SceneCopy key={s.id} s={s} index={i} active={i === scene} onShowCollection={onShowCollection} onOpenStudio={onOpenStudio} onSkip={skip} />
          ))}
        </div>

        <nav className="film-index" aria-label="Rooms">
          {HERO_SCENES.map((s, i) => (
            <button key={s.id} type="button" className={i === scene ? 'is-active' : ''} onClick={() => jumpTo(i)} aria-label={`Go to ${s.kicker}`}>
              <span>{String(i + 1).padStart(2, '0')}</span>
            </button>
          ))}
        </nav>

        <div className="film-foot">
          <div className="film-rail" aria-hidden="true"><div ref={railRef} /></div>
          <p className="film-note">Manufacturer room renders. Colours vary with screen and light — see samples in store.</p>
          <button type="button" className="film-skip" onClick={skip}>Skip to collections <span aria-hidden="true">↓</span></button>
        </div>
        {scene === 0 && <div className="film-cue" aria-hidden="true"><span /></div>}
      </div>
    </section>
  );
}

function SceneCopy({ s, index, active, onShowCollection, onOpenStudio, onSkip }: { s: HeroScene; index: number; active: boolean; onShowCollection: (slug: string) => void; onOpenStudio: () => void; onSkip: () => void }) {
  const Heading = index === 0 ? 'h1' : 'h2';
  const last = index === N - 1;
  return (
    <div className={`film-copy ${active ? 'is-active' : ''}`} aria-hidden={!active}>
      <p className="film-kicker"><span>{String(index + 1).padStart(2, '0')}</span>{s.kicker}</p>
      <Heading className="film-title">
        {s.title.map((line, i) => (
          <span className="line" key={i}><span style={{ transitionDelay: active ? `${100 + i * 90}ms` : '0ms' }}>{line}</span></span>
        ))}
      </Heading>
      <p className="film-body">{s.body}</p>
      <div className="film-actions">
        {s.shown && (
          <button type="button" tabIndex={active ? 0 : -1} className="film-shown" onClick={() => onShowCollection(s.shown!.collection)}>
            <span>Shown</span> {s.shown.label} <span aria-hidden="true">→</span>
          </button>
        )}
        {last && (
          <>
            <button type="button" className="btn btn--light" tabIndex={active ? 0 : -1} onClick={onSkip}>Explore the catalogue</button>
            <button type="button" className="btn btn--ghost-light" tabIndex={active ? 0 : -1} onClick={onOpenStudio}>Open the Material Studio</button>
          </>
        )}
      </div>
    </div>
  );
}

/** Reduced motion: the same rooms as a calm, normally scrolling list. */
function StillHero({ onShowCollection, onOpenStudio }: Props) {
  const [first, ...rest] = HERO_SCENES;
  return (
    <section className="film-still" aria-label="Rooms finished with Mantra Lam and Mystic surfaces">
      <div className="film-still-lead">
        <img src={SRC(first.img, 1280)} srcSet={`${SRC(first.img, 1280)} 1280w, ${SRC(first.img, 2400)} 2400w`} sizes="100vw" alt={first.shown?.label ?? ''} />
        <div className="film-still-copy">
          <p className="film-kicker">{first.kicker}</p>
          <h1 className="film-title is-static">{first.title.map((l) => <span className="line" key={l}><span>{l}</span></span>)}</h1>
          <p className="film-body">{first.body}</p>
          <div className="film-actions">
            <button type="button" className="btn btn--light" onClick={() => document.getElementById('catalogue')?.scrollIntoView()}>Explore the catalogue</button>
            <button type="button" className="btn btn--ghost-light" onClick={onOpenStudio}>Open the Material Studio</button>
          </div>
        </div>
      </div>
      <ul className="film-still-list">
        {rest.map((s) => (
          <li key={s.id}>
            <img src={SRC(s.img, 1280)} alt={s.shown?.label ?? ''} loading="lazy" />
            <p className="film-kicker">{s.kicker}</p>
            <h2>{s.title.join(' ')}</h2>
            <p>{s.body}</p>
            {s.shown && <button type="button" className="film-shown" onClick={() => onShowCollection(s.shown!.collection)}><span>Shown</span> {s.shown.label} →</button>}
          </li>
        ))}
      </ul>
    </section>
  );
}
