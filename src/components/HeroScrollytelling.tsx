import React, { useState, useEffect, useRef, useMemo } from 'react';
import type { Product, SpatialStageConfig } from '../types';

interface HeroScrollytellingProps {
  products: Product[];
  stages?: SpatialStageConfig[];
  onSelectProduct: (product: Product) => void;
  onJumpToCatalogue: (category?: string) => void;
}

export const HeroScrollytelling: React.FC<HeroScrollytellingProps> = ({
  products,
  stages: customStages,
  onSelectProduct,
  onJumpToCatalogue,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activePinId, setActivePinId] = useState<string | null>(null);

  // Fallback product lookups
  const mn33Prod =
    products.find((p) => p.design_code === 'MN-33') ||
    products.find((p) => p.name.includes('MN-33')) ||
    products[0];

  const louverProd =
    products.find((p) => p.design_code === 'FLUTES-VINTAGE-2024') ||
    products.find((p) => p.name.toLowerCase().includes('louver') || p.name.toLowerCase().includes('fluted')) ||
    products[0];

  const laminateProd =
    products.find((p) => p.design_code === 'ML-8356') ||
    products.find((p) => p.category.includes('Laminate Sheet')) ||
    products[0];

  const rattanProd =
    products.find((p) => p.design_code === 'RTX-01-NAT') ||
    products.find((p) => p.design_code.startsWith('RTX')) ||
    products.find((p) => p.category.includes('Webbing')) ||
    products[0];

  useEffect(() => {
    const handleScroll = () => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const scrollableHeight = rect.height - window.innerHeight;
      if (scrollableHeight <= 0) return;

      const currentScroll = -rect.top;
      const progress = Math.min(Math.max(currentScroll / scrollableHeight, 0), 1);
      setScrollProgress(progress);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Built-in default stages if no customStages provided
  const stages = useMemo(() => {
    if (customStages && customStages.length > 0) {
      return customStages;
    }
    return [
      {
        index: 0,
        number: '01',
        title: 'Living Room',
        headline: 'Surfaces That Define Spaces.',
        subline: 'Mystic MN-33 Cobblestone 3D Relief Feature Wall & Curated Living Ambience',
        image: './images/rooms/living_room_mn33.jpg',
        pins: [
          {
            id: 'pin-mn33',
            x: '28%',
            y: '38%',
            productId: mn33Prod.id,
            label: 'Mystic MN-33 Cobblestone',
            spec: 'Matte White 3D Relief Charcoal Wall Panel',
            side: 'right' as const,
          },
        ],
      },
      {
        index: 1,
        number: '02',
        title: 'Architectural Kitchen',
        headline: 'Precision Craftsmanship.',
        subline: 'Flutes Vintage Charcoal Louvers on Island & Mantra Lam Roman Fabric Ivory Cabinetry',
        image: './images/rooms/kitchen.jpg',
        pins: [
          {
            id: 'pin-kitchen-louver',
            x: '48%',
            y: '56%',
            productId: louverProd.id,
            label: 'Flutes Vintage Louver Panel',
            spec: 'Slim Fit Charcoal Slat Louver Island Front',
            side: 'right' as const,
          },
          {
            id: 'pin-kitchen-laminate',
            x: '76%',
            y: '30%',
            productId: laminateProd.id,
            label: 'Mantra Lam ML-8356',
            spec: 'Roman Fabric Ivory Textured Cabinetry',
            side: 'left' as const,
          },
        ],
      },
      {
        index: 2,
        number: '03',
        title: 'Master Bedroom',
        headline: 'Tactile Architectural Serenity.',
        subline: 'Full-Height Flutes Vintage Charcoal Louver Feature Wall with Cove LED Glow',
        image: './images/rooms/bedroom.jpg',
        pins: [
          {
            id: 'pin-bedroom-louver',
            x: '50%',
            y: '34%',
            productId: louverProd.id,
            label: 'Flutes Vintage Louver Slat Wall',
            spec: 'Slim Fit Fluted Charcoal Acoustic Louver Panel',
            side: 'right' as const,
          },
        ],
      },
      {
        index: 3,
        number: '04',
        title: 'Walk-In Wardrobe Suite',
        headline: 'Bespoke Dressing Architecture.',
        subline: 'Hand-Woven Natural Rattan Cane Webbing Inset Tall Wardrobe Doors',
        image: './images/rooms/wardrobe.jpg',
        pins: [
          {
            id: 'pin-wardrobe-cane',
            x: '34%',
            y: '42%',
            productId: rattanProd.id,
            label: 'Rattanex Natural Cane Webbing',
            spec: 'Hand-Woven Octagonal Natural Cane Mesh Door Insets',
            side: 'right' as const,
          },
        ],
      },
    ];
  }, [customStages, mn33Prod.id, louverProd.id, laminateProd.id, rattanProd.id]);

  // Determine active stage (0 to 3)
  const currentStage = Math.min(Math.floor(scrollProgress * 4), stages.length - 1);

  const activeStage = stages[currentStage] || stages[0];
  const activePinObj = activeStage.pins.find((p) => p.id === activePinId);
  const activePinProduct = activePinObj
    ? products.find((p) => p.id === activePinObj.productId) || products[0]
    : null;

  return (
    <div ref={containerRef} className="relative w-full h-[400vh] bg-neutral-950">
      {/* Sticky Fullscreen Pinned Viewport */}
      <div className="sticky top-0 h-screen min-h-[100dvh] h-[100dvh] w-full overflow-hidden flex flex-col justify-between">
        {/* Layered Room Scenes with Smooth Motion Transitions (z-0) */}
        <div className="absolute inset-0 z-0">
          {stages.map((stage) => {
            const stageProgress = (scrollProgress - stage.index * 0.25) / 0.25;
            const isVisible = stageProgress >= -0.2 && stageProgress <= 1.2;
            const opacity = Math.max(0, Math.min(1, 1 - Math.abs(scrollProgress * 4 - (stage.index + 0.5)) * 1.4));
            const scale = 1.06 - stageProgress * 0.06;

            if (!isVisible) return null;

            return (
              <div
                key={stage.number}
                className="absolute inset-0 transition-opacity duration-500 ease-out"
                style={{ opacity }}
              >
                <img
                  src={stage.image}
                  alt={stage.title}
                  className="w-full h-full object-cover object-center transform transition-transform duration-500 ease-out"
                  style={{
                    transform: `scale(${Math.max(1, Math.min(1.08, scale))})`,
                    willChange: 'transform, opacity',
                  }}
                />
                {/* Architectural gradient overlays */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/50 pointer-events-none" />
              </div>
            );
          })}
        </div>

        {/* High-Priority Interactive Hotspot Pins Overlay (z-30) */}
        <div className="absolute inset-0 z-30 pointer-events-none">
          {activeStage.pins.map((pin) => {
            const isPinActive = activePinId === pin.id;
            const isAlignLeft = pin.side === 'left';
            const matchedProduct = products.find((p) => p.id === pin.productId) || products[0];

            return (
              <div
                key={pin.id}
                className="absolute group pointer-events-auto"
                style={{ left: pin.x, top: pin.y, transform: 'translate(-50%, -50%)' }}
              >
                {/* Pulsing Pin Button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActivePinId(isPinActive ? null : pin.id);
                  }}
                  className="relative flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 focus:outline-none cursor-pointer"
                  title={pin.label}
                  aria-label={`Inspect ${pin.label}`}
                >
                  <span className="animate-ping absolute inline-flex h-7 w-7 sm:h-8 sm:w-8 rounded-full bg-white opacity-70" />
                  <span className="relative inline-flex rounded-full h-4.5 w-4.5 sm:h-5 sm:w-5 bg-white border-2 border-neutral-900 shadow-xl transition-transform group-hover:scale-110" />
                </button>

                {/* Desktop Floating Material Card */}
                <div
                  className={`hidden sm:block absolute ${
                    isAlignLeft ? 'right-full mr-3' : 'left-full ml-3'
                  } -top-10 w-72 bg-white p-4 border border-neutral-200 rounded-md shadow-xl text-neutral-900 transition-all duration-200 z-40 ${
                    isPinActive
                      ? 'opacity-100 scale-100 pointer-events-auto'
                      : 'opacity-0 scale-95 pointer-events-none group-hover:opacity-100 group-hover:scale-100 group-hover:pointer-events-auto'
                  }`}
                >
                  <div className="flex items-start gap-3 mb-2.5">
                    <div className="w-14 h-14 bg-neutral-100 border border-neutral-200 rounded shrink-0 overflow-hidden">
                      <img
                        src={matchedProduct.primary_image}
                        alt={matchedProduct.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="text-xs uppercase tracking-wider text-neutral-500 block font-semibold">
                        {matchedProduct.design_code}
                      </span>
                      <h4 className="text-xs font-semibold text-neutral-900 line-clamp-1">
                        {matchedProduct.name}
                      </h4>
                      <span className="text-xs text-neutral-600 block truncate mt-0.5">
                        {pin.spec}
                      </span>
                    </div>
                  </div>

                  {/* Edge-band strip callout */}
                  {matchedProduct.edgeband_image && (
                    <div className="text-xs text-neutral-700 bg-neutral-100 px-2 py-1 rounded border border-neutral-200 mb-2.5">
                      Matching 22mm Edge Band
                    </div>
                  )}

                  {/* Action Button: Direct Specification Inspection */}
                  <div className="pt-2 border-t border-neutral-100">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectProduct(matchedProduct);
                      }}
                      className="w-full py-2 px-3 bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium tracking-wide uppercase rounded transition-colors text-center"
                    >
                      Inspect Specification
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Mobile Docked Bottom Sheet for Active Pin */}
        {activePinObj && activePinProduct && (
          <div className="sm:hidden fixed bottom-4 left-3 right-3 z-50 bg-white p-4 border border-neutral-200 rounded-lg shadow-2xl text-neutral-900">
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-12 h-12 bg-neutral-100 border border-neutral-200 rounded shrink-0 overflow-hidden">
                  <img
                    src={activePinProduct.primary_image}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <span className="text-xs uppercase tracking-wider text-neutral-500 font-semibold block truncate">
                    {activePinProduct.design_code}
                  </span>
                  <h4 className="text-xs font-semibold text-neutral-900 truncate">
                    {activePinProduct.name}
                  </h4>
                  <p className="text-xs text-neutral-600 truncate">{activePinObj.spec}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActivePinId(null)}
                className="p-1 text-neutral-500 hover:text-neutral-900 shrink-0 text-sm"
              >
                ✕
              </button>
            </div>

            <div className="pt-2 border-t border-neutral-100">
              <button
                type="button"
                onClick={() => {
                  onSelectProduct(activePinProduct);
                  setActivePinId(null);
                }}
                className="w-full py-2.5 bg-neutral-900 text-white text-xs font-medium tracking-wide uppercase rounded active:bg-neutral-800 text-center"
              >
                Inspect Specification
              </button>
            </div>
          </div>
        )}

        {/* Top HUD: Brand Bar */}
        <div className="relative z-20 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-8 flex items-center justify-between text-white pointer-events-none">
          <div className="flex items-center gap-2 sm:gap-3 pointer-events-auto">
            <span className="w-2 h-2 rounded-full bg-white" />
            <span className="text-xs uppercase tracking-wider font-semibold text-neutral-200">
              Showroom Spaces
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs text-neutral-200 pointer-events-auto bg-neutral-900/90 px-3 py-1 rounded border border-neutral-700">
            <span className="text-white font-bold">{activeStage.number}</span>
            <span className="text-neutral-500">/</span>
            <span>04</span>
            <span className="text-neutral-600 hidden xs:inline">|</span>
            <span className="uppercase text-white font-medium hidden xs:inline">{activeStage.title}</span>
          </div>
        </div>

        {/* Center / Bottom Editorial Headline */}
        <div className="relative z-20 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pb-6 sm:pb-12 lg:pb-16 flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-8 pointer-events-none">
          <div className="max-w-xl text-white">
            <div className="text-xs font-semibold uppercase tracking-wider text-neutral-300 mb-2 pointer-events-auto">
              Application: {activeStage.title}
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-5xl text-white font-bold leading-tight tracking-tight">
              {activeStage.headline}
            </h1>

            <p className="text-sm sm:text-base text-neutral-300 font-normal mt-2 sm:mt-3 leading-relaxed line-clamp-2 sm:line-clamp-none">
              {activeStage.subline}
            </p>

            <div className="flex items-center gap-3 mt-4 sm:mt-6 pointer-events-auto">
              <button
                type="button"
                onClick={() => onJumpToCatalogue()}
                className="px-5 py-2.5 sm:px-6 sm:py-3 rounded bg-white hover:bg-neutral-100 text-neutral-950 text-xs font-semibold uppercase tracking-wider transition-colors shadow"
              >
                Explore Catalogue
              </button>
            </div>
          </div>

          {/* Right Side Navigation */}
          <div className="flex items-center md:flex-col md:items-end justify-between md:justify-start gap-2 sm:gap-2.5 pointer-events-auto pt-1 sm:pt-0">
            {/* Desktop Stage Indicators */}
            <div className="hidden md:flex flex-col gap-1.5">
              <span className="text-xs text-neutral-400 uppercase tracking-wider font-semibold pl-1 mb-1">
                Spaces
              </span>
              {stages.map((stg) => (
                <div
                  key={stg.number}
                  className={`flex items-center gap-3 px-3 py-1.5 rounded text-xs transition-colors ${
                    currentStage === stg.index
                      ? 'bg-white text-neutral-900 font-bold shadow-sm'
                      : 'bg-neutral-900/80 text-neutral-300 border border-neutral-800'
                  }`}
                >
                  <span className="text-xs text-neutral-500 font-mono">{stg.number}</span>
                  <span className="text-xs uppercase">{stg.title}</span>
                </div>
              ))}
            </div>

            {/* Mobile Progress Indicators */}
            <div className="md:hidden flex items-center gap-1.5 bg-neutral-900/90 px-3 py-1.5 rounded border border-neutral-800">
              {stages.map((stg) => (
                <div
                  key={stg.number}
                  className={`h-1.5 rounded transition-all duration-300 ${
                    currentStage === stg.index ? 'w-5 bg-white' : 'w-1.5 bg-neutral-600'
                  }`}
                />
              ))}
            </div>

            {/* Scroll Indicator Prompt */}
            <div className="flex items-center gap-1.5 text-xs text-neutral-400">
              <span className="hidden xs:inline">Scroll down to explore</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
