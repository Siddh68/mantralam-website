import React from 'react';

export const AboutSection: React.FC = () => {
  return (
    <section id="about" className="py-16 sm:py-24 bg-neutral-50 border-b border-neutral-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
          
          {/* Left: Brand Identity & Warehouse Verification */}
          <div className="lg:col-span-5 flex flex-col items-start gap-6">
            <div className="bg-white p-6 sm:p-8 border border-neutral-200 rounded-md shadow-sm w-full flex flex-col items-center text-center">
              <img 
                src="./images/logo.png" 
                alt="Mantra Lam Luxury Laminates" 
                className="h-24 w-auto object-contain mb-6"
              />
              <span className="text-xs uppercase tracking-wider text-neutral-500 font-semibold">
                Established 1998, Bengaluru
              </span>
              <h3 className="text-2xl font-bold text-neutral-900 mt-1">
                MAHAVEER DECOR WORLD
              </h3>
              <p className="text-xs text-neutral-600 mt-1">
                Proprietor: <strong className="text-neutral-900">NIKESH JAIN</strong>
              </p>
              <div className="mt-6 pt-6 border-t border-neutral-100 text-xs text-neutral-600 leading-relaxed text-left w-full">
                <span className="text-xs uppercase tracking-wider text-neutral-500 font-semibold block mb-1">
                  Distribution Hub
                </span>
                <span>
                  No. 18/1, Godown No. 2, Sunder Industrial Estate, New Timber Yard Layout, Mysore Road, Urban, Sudhama Nagar, Bengaluru, Karnataka - 560026
                </span>
              </div>
            </div>
          </div>

          {/* Right: Editorial Story */}
          <div className="lg:col-span-7 flex flex-col gap-5">
            <span className="text-xs uppercase tracking-wider text-neutral-500 font-semibold">
              Heritage and Architectural Standards
            </span>

            <h2 className="text-2xl sm:text-3xl md:text-4xl text-neutral-900 font-bold leading-tight">
              A Trusted Partner for Architectural Surfaces & Fine Interior Materials
            </h2>

            <p className="text-sm text-neutral-600 leading-relaxed">
              Under the leadership of proprietor <strong>Nikesh Jain</strong>, Mahaveer Decor World has served as a premier distribution hub and material supplier for Bengaluru’s architecture, interior design, and bespoke furniture community.
            </p>

            <p className="text-sm text-neutral-600 leading-relaxed">
              Our curated collection spans high-pressure decorative laminates from Mantra Lam, natural hand-woven cane webbing by Rattanex, geometric acoustic relief panels by Mystic 3D, luxury acrylic marble slabs, and calibrated structural plywood. We bridge manufacturing precision with spatial aesthetics to ensure every surface delivers lasting visual dignity and technical durability.
            </p>

            {/* Architectural Highlights */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-neutral-200">
              <div className="p-4 bg-white border border-neutral-200 rounded-md shadow-sm">
                <span className="text-xs uppercase tracking-wider text-neutral-500 font-semibold block mb-1">
                  Traceable Provenance
                </span>
                <h4 className="text-sm font-semibold text-neutral-900">
                  Factory-Certified Collections
                </h4>
                <p className="text-xs text-neutral-600 mt-1 leading-relaxed">
                  Every sheet and panel is sourced directly from authenticated manufacturing collections with full batch consistency.
                </p>
              </div>

              <div className="p-4 bg-white border border-neutral-200 rounded-md shadow-sm">
                <span className="text-xs uppercase tracking-wider text-neutral-500 font-semibold block mb-1">
                  Logistical Capacity
                </span>
                <h4 className="text-sm font-semibold text-neutral-900">
                  Trade & Commercial Supply
                </h4>
                <p className="text-xs text-neutral-600 mt-1 leading-relaxed">
                  Warehoused stock ready for rapid dispatch across commercial developments, bespoke residences, and architectural tenders.
                </p>
              </div>
            </div>

          </div>

        </div>
      </div>
    </section>
  );
};
