import React from 'react';
import { MapPin, Phone, Mail, ExternalLink, Lock } from 'lucide-react';

interface FooterProps {
  onOpenAdmin?: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onOpenAdmin }) => {
  return (
    <footer className="w-full bg-[#151412] text-neutral-200 pt-16 sm:pt-24 pb-10 sm:pb-12">
      <div className="sx-wrap">
        <p className="font-display text-[clamp(44px,8vw,120px)] leading-[.95] tracking-tight text-[#f3f0ea] mb-12 sm:mb-16">
          Surfaces that<br />define spaces.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 md:gap-12 pb-10 sm:pb-14 border-b border-neutral-800">
          
          {/* Brand & Identity Column */}
          <div className="lg:col-span-5 flex flex-col items-start gap-4">
            <div className="flex items-center gap-3">
              <img 
                src="./images/logo.png" 
                alt="Mantra Lam Luxury Laminates" 
                className="h-10 w-auto object-contain bg-white rounded p-1"
              />
              <div className="flex flex-col">
                <span className="text-base font-bold tracking-tight uppercase text-white">
                  Mahaveer Decor World
                </span>
                <span className="text-xs uppercase text-neutral-400">
                  Architectural Materials, Bengaluru
                </span>
              </div>
            </div>

            <p className="text-xs text-neutral-400 leading-relaxed max-w-sm mt-2">
              Wholesale distributor and architectural supplier of decorative laminates, louvers, 
              acrylic sheets, natural cane webbing, and calibrated plywood boards.
            </p>

            <div className="text-xs text-neutral-300 mt-1">
              Proprietor: <strong className="text-white">NIKESH JAIN</strong>
            </div>
          </div>

          {/* Collections Column */}
          <div className="lg:col-span-3 flex flex-col gap-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-200">
              Collections
            </h4>
            <ul className="flex flex-col gap-2 text-xs text-neutral-400">
              <li><a href="#collection/walluxe" className="hover:text-white transition-colors">Walluxe louvers</a></li>
              <li><a href="#collection/carbon-charcoal" className="hover:text-white transition-colors">Carbon charcoal panels</a></li>
              <li><a href="#collection/acrylic-resin-alabaster" className="hover:text-white transition-colors">Alabaster &amp; backlit panels</a></li>
              <li><a href="#collection/mantralam-laminates" className="hover:text-white transition-colors">Mantra Lam laminates</a></li>
              <li><a href="#collection/rattanex" className="hover:text-white transition-colors">Rattanex cane webbing</a></li>
              <li><a href="#studio" className="hover:text-white transition-colors">Material Studio</a></li>
              <li><a href="#ranges" className="hover:text-white transition-colors">Website catalogue</a></li>
            </ul>
          </div>

          {/* Official Bengaluru Contact Column */}
          <div className="lg:col-span-4 flex flex-col gap-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-200">
              Bengaluru Godown & Trade Office
            </h4>
            <div className="flex flex-col gap-3 text-xs text-neutral-400">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-neutral-400 shrink-0 mt-0.5" />
                <span className="leading-relaxed">
                  No. 18/1, Godown No. 2, Sunder Industrial Estate, New Timber Yard Layout, Mysore Road, Urban, Sudhama Nagar, Bengaluru, Karnataka, India - 560026
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-neutral-400 shrink-0" />
                <div className="flex items-center gap-2">
                  <a href="tel:9845236513" className="hover:text-white transition-colors">9845236513</a>
                  <span>/</span>
                  <a href="tel:9448142216" className="hover:text-white transition-colors">9448142216</a>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-neutral-400 shrink-0" />
                <div className="flex flex-col">
                  <a href="mailto:mahaveerdecorworld@gmail.com" className="hover:text-white transition-colors">mahaveerdecorworld@gmail.com</a>
                  <a href="mailto:royaloutletdecor@gmail.com" className="hover:text-white transition-colors">royaloutletdecor@gmail.com</a>
                </div>
              </div>

              <a 
                href="https://maps.app.goo.gl/bGc3YFm2K21M5ajb8" 
                target="_blank" 
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-neutral-300 hover:text-white transition-colors font-medium mt-1"
              >
                <span>Open in Google Maps</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

        </div>

        {/* Bottom Sub-Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <div>
            &copy; 2026 MAHAVEER DECOR WORLD. All rights reserved.
          </div>
          <div className="flex items-center gap-4">
            <span>Architectural Surfaces, Bengaluru</span>
            {onOpenAdmin && (
              <>
                <span className="text-neutral-700">|</span>
                <button
                  onClick={onOpenAdmin}
                  className="hover:text-white transition-colors flex items-center gap-1"
                >
                  <Lock className="w-3 h-3 text-neutral-400" />
                  <span>Admin Portal</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
};
