import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut, Share2, ExternalLink } from 'lucide-react';

export interface LightboxItem {
  kind: 'image' | 'video' | 'pdf';
  /** full-size image URL, or an embeddable viewer URL for video / pdf */
  src: string;
  title: string;
  caption?: string;
  /** link opened by "Open original" */
  original?: string;
}

interface Props {
  items: LightboxItem[];
  index: number | null;
  onIndex: (i: number | null) => void;
}

/** Full-screen viewer: arrows / swipe to move, click or the lens to zoom (pan follows the pointer). */
export function Lightbox({ items, index, onIndex }: Props) {
  const [zoom, setZoom] = useState(false);
  const [origin, setOrigin] = useState('50% 50%');
  const [note, setNote] = useState('');
  const touchX = useRef<number | null>(null);
  const open = index !== null && items[index];

  useEffect(() => setZoom(false), [index]);

  useEffect(() => {
    if (index === null) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onIndex(null);
      if (e.key === 'ArrowRight') onIndex((index + 1) % items.length);
      if (e.key === 'ArrowLeft') onIndex((index - 1 + items.length) % items.length);
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
      document.body.style.overflow = prev;
    };
  }, [index, items.length, onIndex]);

  if (!open || index === null) return null;
  const item = items[index];
  const go = (d: number) => onIndex((index + d + items.length) % items.length);

  const shareText = `${item.title}${item.caption ? ` — ${item.caption}` : ''}\n${location.href}`;
  const share = async () => {
    if (navigator.share) {
      try { await navigator.share({ title: item.title, text: item.caption, url: location.href }); } catch { /* cancelled */ }
      return;
    }
    await navigator.clipboard?.writeText(shareText);
    setNote('Link copied');
    setTimeout(() => setNote(''), 1800);
  };

  return (
    <div className="lb" role="dialog" aria-modal="true" aria-label={item.title}>
      <div className="lb-bar">
        <div className="lb-title">
          <strong>{item.title}</strong>
          {item.caption && <span>{item.caption}</span>}
        </div>
        <div className="lb-tools">
          <span className="lb-count">{index + 1} / {items.length}</span>
          {item.kind === 'image' && (
            <button type="button" onClick={() => setZoom((z) => !z)} aria-label={zoom ? 'Zoom out' : 'Zoom in'}>
              {zoom ? <ZoomOut size={18} /> : <ZoomIn size={18} />}
            </button>
          )}
          <button type="button" onClick={share} aria-label="Share"><Share2 size={18} /></button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
            target="_blank"
            rel="noreferrer"
            aria-label="Share on WhatsApp"
            className="lb-wa"
          >
            WhatsApp
          </a>
          {item.original && (
            <a href={item.original} target="_blank" rel="noreferrer" aria-label="Open original"><ExternalLink size={18} /></a>
          )}
          <button type="button" onClick={() => onIndex(null)} aria-label="Close viewer"><X size={20} /></button>
        </div>
      </div>

      <div
        className="lb-stage"
        onClick={(e) => e.target === e.currentTarget && onIndex(null)}
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null || zoom) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
          touchX.current = null;
        }}
      >
        {item.kind === 'image' ? (
          <img referrerPolicy="no-referrer"
            key={item.src}
            src={item.src}
            alt={item.title}
            className={zoom ? 'lb-img is-zoom' : 'lb-img'}
            style={{ transformOrigin: origin }}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
              setZoom((z) => !z);
            }}
            onMouseMove={(e) => {
              if (!zoom) return;
              const r = e.currentTarget.getBoundingClientRect();
              setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
            }}
          />
        ) : (
          <iframe referrerPolicy="no-referrer" key={item.src} src={item.src} title={item.title} className="lb-frame" allow="autoplay; fullscreen" allowFullScreen />
        )}
      </div>

      {items.length > 1 && (
        <>
          <button type="button" className="lb-nav lb-prev" onClick={() => go(-1)} aria-label="Previous"><ChevronLeft size={28} /></button>
          <button type="button" className="lb-nav lb-next" onClick={() => go(1)} aria-label="Next"><ChevronRight size={28} /></button>
        </>
      )}
      {note && <div className="lb-note">{note}</div>}
    </div>
  );
}
