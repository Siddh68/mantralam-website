import React, { useState } from 'react';
import { Search, ShoppingBag, Menu, X, Lock, ShieldCheck } from 'lucide-react';

interface NavbarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  enquiryCount: number;
  onOpenEnquiryList: () => void;
  isAdminAuthenticated: boolean;
  onOpenAdmin: () => void;
  /** kept for API compatibility; the bar is always reachable now */
  visible?: boolean;
  /** true while the cinematic hero is under the bar: transparent, lighter chrome */
  overlay?: boolean;
}

const LINKS: Array<[string, string]> = [
  ['#collections', 'Collections'],
  ['#studio', 'Material Studio'],
  ['#catalogue', 'Catalogue'],
  ['#applications', 'Applications'],
  ['#contact', 'Contact'],
];

export const Navbar: React.FC<NavbarProps> = ({
  searchQuery,
  onSearchChange,
  enquiryCount,
  onOpenEnquiryList,
  isAdminAuthenticated,
  onOpenAdmin,
  overlay = false,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const solid = !overlay || mobileMenuOpen;

  return (
    <header className={`site-nav ${solid ? 'is-solid' : 'is-overlay'}`}>
      <div className="site-nav-inner">
        <a href="#" className="site-nav-brand" aria-label="Mantra Lam Studio by Mahaveer Decor World, home">
          <img src="./images/logo.png" alt="Mantra Lam Luxury Laminates" className="site-nav-logo" />
          <span className="site-nav-dealer">
            <span>Mahaveer Decor World</span>
            <span>Bengaluru · Since 1998</span>
          </span>
        </a>

        <nav className="site-nav-links" aria-label="Primary">
          {LINKS.map(([href, label]) => (
            <a key={href} href={href}>{label}</a>
          ))}
        </nav>

        <div className="site-nav-actions">
          {searchOpen ? (
            <div className="site-nav-search">
              <Search className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth' });
                  if (e.key === 'Escape') setSearchOpen(false);
                }}
                placeholder="Search name or code"
                aria-label="Search the catalogue"
              />
              <button type="button" onClick={() => setSearchOpen(false)} aria-label="Close search">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button type="button" className="site-nav-icon" onClick={() => setSearchOpen(true)} aria-label="Search the catalogue">
              <Search className="w-4 h-4" />
            </button>
          )}

          <button type="button" className="site-nav-enquiry" onClick={onOpenEnquiryList}>
            <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Enquiry list</span>
            {enquiryCount > 0 && <span className="site-nav-count">{enquiryCount}</span>}
          </button>

          <button
            type="button"
            className="site-nav-icon md:hidden"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="site-nav-drawer md:hidden">
          {LINKS.map(([href, label]) => (
            <a key={href} href={href} onClick={() => setMobileMenuOpen(false)}>{label}</a>
          ))}
          <a href="#about" onClick={() => setMobileMenuOpen(false)}>About</a>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenAdmin();
            }}
          >
            {isAdminAuthenticated ? <ShieldCheck className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
            <span>{isAdminAuthenticated ? 'Admin panel' : 'Admin'}</span>
          </button>
          <p>
            Sunder Industrial Estate, Mysore Road, Bengaluru
            <a href="tel:9845236513">+91 98452 36513</a>
          </p>
        </div>
      )}
    </header>
  );
};
