import React, { useState, useEffect } from 'react';

interface IntroLoaderProps {
  onComplete?: () => void;
  durationMs?: number;
}

export const IntroLoader: React.FC<IntroLoaderProps> = ({ 
  onComplete,
  durationMs = 1500 
}) => {
  const [phase, setPhase] = useState<'visible' | 'fading' | 'hidden'>('visible');

  useEffect(() => {
    const fadeTimer = setTimeout(() => {
      setPhase('fading');
    }, durationMs - 400);

    const hideTimer = setTimeout(() => {
      setPhase('hidden');
      if (onComplete) onComplete();
    }, durationMs);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, [durationMs, onComplete]);

  if (phase === 'hidden') return null;

  return (
    <aside 
      aria-label="Loading Studio Experience"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-white transition-opacity duration-500 ease-out select-none ${
        phase === 'fading' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Center Branding Content */}
      <div className="relative z-10 flex flex-col items-center max-w-sm px-6 text-center">
        {/* Official Mantra Lam Logo Asset */}
        <div className="relative mb-6">
          <img 
            src="./images/logo.png" 
            alt="Mantra Lam Luxury Laminates" 
            className="h-20 sm:h-24 w-auto object-contain"
          />
        </div>

        {/* Brand Typography */}
        <div className="flex flex-col items-center gap-1.5 mb-6">
          <span className="text-lg sm:text-xl font-bold tracking-tight text-neutral-900 uppercase">
            Mahaveer Decor World
          </span>
          <span className="text-xs uppercase tracking-wider text-neutral-500 font-semibold">
            Architectural Surfaces Studio
          </span>
        </div>

        {/* Loading Bar */}
        <div className="w-48 h-[2px] bg-neutral-200 rounded-full overflow-hidden relative">
          <div 
            className="absolute inset-y-0 left-0 bg-neutral-900 rounded-full animate-loaderProgress"
            style={{ width: '100%' }}
          />
        </div>

        <p className="mt-4 text-xs font-normal text-neutral-500 tracking-wide">
          Loading surface collection...
        </p>
      </div>

      {/* Trade Footnote */}
      <div className="absolute bottom-6 text-xs text-neutral-400 tracking-wider uppercase">
        Bengaluru, Mysore Road, Since 1998
      </div>
    </aside>
  );
};
