import React, { useState } from 'react';
import { Search, ShoppingBag, Menu, X, Phone, MapPin, Lock, ShieldCheck } from 'lucide-react';

interface NavbarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  enquiryCount: number;
  onOpenEnquiryList: () => void;
  isAdminAuthenticated: boolean;
  onOpenAdmin: () => void;
  visible?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  searchQuery,
  onSearchChange,
  enquiryCount,
  onOpenEnquiryList,
  isAdminAuthenticated,
  onOpenAdmin,
  visible = true,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <header 
      className={`fixed top-0 left-0 right-0 z-40 w-full bg-white border-b border-neutral-200 shadow-sm transition-all duration-300 ease-out ${
        visible 
          ? 'translate-y-0 opacity-100 pointer-events-auto' 
          : '-translate-y-full opacity-0 pointer-events-none'
      }`}
    >
      {/* Top micro bar for verified contacts & admin access */}
      <div className="hidden lg:flex items-center justify-between px-8 py-1.5 bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-600">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-neutral-500" />
            <span>Sunder Industrial Estate, Mysore Road, Bengaluru</span>
          </div>
          <span className="text-neutral-300">|</span>
          <div className="flex items-center gap-2">
            <Phone className="w-3.5 h-3.5 text-neutral-500" />
            <span>Trade Enquiries:</span>
            <a href="tel:9845236513" className="hover:text-neutral-900 transition-colors font-medium">9845236513</a>
            <span>/</span>
            <a href="tel:9448142216" className="hover:text-neutral-900 transition-colors font-medium">9448142216</a>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={onOpenAdmin}
            className={`transition-colors font-medium flex items-center gap-1.5 text-xs px-2 py-0.5 rounded ${
              isAdminAuthenticated
                ? 'bg-emerald-100 text-emerald-800 font-bold border border-emerald-300'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
            title="Administrator Portal"
          >
            {isAdminAuthenticated ? <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> : <Lock className="w-3 h-3 text-neutral-500" />}
            <span>{isAdminAuthenticated ? 'Admin Dashboard (Active)' : 'Admin Login'}</span>
          </button>
          <span className="text-neutral-300">|</span>
          <a 
            href="https://maps.app.goo.gl/bGc3YFm2K21M5ajb8" 
            target="_blank" 
            rel="noreferrer"
            className="hover:text-neutral-900 transition-colors font-medium"
          >
            Google Maps Location
          </a>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-3 sm:gap-6">
        {/* Brand identity */}
        <a href="#" className="flex items-center gap-2 sm:gap-3.5 group min-w-0">
          <img 
            src="./images/logo.png" 
            alt="Mantra Lam Luxury Laminates" 
            className="h-8 sm:h-11 w-auto object-contain shrink-0"
          />
          <div className="flex flex-col border-l border-neutral-300 pl-2 sm:pl-3.5 py-0.5 min-w-0">
            <span className="text-sm sm:text-base lg:text-lg font-bold tracking-tight text-neutral-900 uppercase leading-tight truncate group-hover:text-neutral-700 transition-colors">
              Mahaveer Decor World
            </span>
            <span className="text-xs uppercase text-neutral-500 font-medium truncate">
              Architectural Surfaces, Bengaluru
            </span>
          </div>
        </a>

        {/* Desktop Links */}
        <nav className="hidden md:flex items-center gap-8 text-xs font-semibold uppercase tracking-wider text-neutral-600">
          <a href="#collections" className="hover:text-neutral-900 transition-colors">Collections</a>
          <a href="#catalogue" className="hover:text-neutral-900 transition-colors">Catalogue</a>
          <a href="#applications" className="hover:text-neutral-900 transition-colors">Applications</a>
          <a href="#about" className="hover:text-neutral-900 transition-colors">About</a>
          <a href="#contact" className="hover:text-neutral-900 transition-colors">Contact</a>
        </nav>

        {/* Actions: Search, Admin Trigger & Enquiry List */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Admin Portal Trigger (Desktop) */}
          <button
            onClick={onOpenAdmin}
            className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-all ${
              isAdminAuthenticated
                ? 'bg-emerald-600 text-white shadow-sm hover:bg-emerald-700'
                : 'bg-white hover:bg-neutral-100 text-neutral-700 border border-neutral-300'
            }`}
            title="Administrator Portal"
          >
            {isAdminAuthenticated ? <ShieldCheck className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5 text-neutral-500" />}
            <span>{isAdminAuthenticated ? 'Admin Panel' : 'Admin'}</span>
          </button>

          {/* Search Trigger */}
          <div className="relative">
            {searchOpen ? (
              <div className="flex items-center bg-neutral-100 border border-neutral-300 rounded px-3 py-1.5 w-36 sm:w-64">
                <Search className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search code..."
                  className="w-full bg-transparent px-2 text-xs text-neutral-900 focus:outline-none placeholder:text-neutral-400"
                />
                <button onClick={() => setSearchOpen(false)} className="text-neutral-500 hover:text-neutral-900">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setSearchOpen(true)}
                className="p-2 sm:p-2.5 rounded hover:bg-neutral-100 text-neutral-600 transition-colors"
                title="Search Catalogue"
              >
                <Search className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Enquiry List Button */}
          <button
            onClick={onOpenEnquiryList}
            className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold tracking-wide transition-colors shadow-sm"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Enquiries</span>
            {enquiryCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-amber-500 text-white text-[10px] flex items-center justify-center font-bold">
                {enquiryCount}
              </span>
            )}
          </button>

          {/* Mobile hamburger */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 text-neutral-800 rounded active:bg-neutral-100"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-neutral-200 px-5 py-5 flex flex-col gap-3 text-xs font-medium uppercase tracking-wider text-neutral-700 shadow-lg">
          <a href="#collections" onClick={() => setMobileMenuOpen(false)} className="py-2 border-b border-neutral-100">Collections</a>
          <a href="#catalogue" onClick={() => setMobileMenuOpen(false)} className="py-2 border-b border-neutral-100">Catalogue Archive</a>
          <a href="#applications" onClick={() => setMobileMenuOpen(false)} className="py-2 border-b border-neutral-100">Applications</a>
          <a href="#about" onClick={() => setMobileMenuOpen(false)} className="py-2 border-b border-neutral-100">About Mahaveer Decor World</a>
          <a href="#contact" onClick={() => setMobileMenuOpen(false)} className="py-2 border-b border-neutral-100">Contact & Location</a>
          <button
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenAdmin();
            }}
            className="flex items-center gap-2 py-2.5 text-neutral-900 font-semibold mt-1"
          >
            {isAdminAuthenticated ? <ShieldCheck className="w-4 h-4 text-emerald-600" /> : <Lock className="w-4 h-4" />}
            <span>{isAdminAuthenticated ? 'Admin Panel (Active)' : 'Admin Portal Login'}</span>
          </button>
          <div className="pt-2 text-xs normal-case text-neutral-500">
            <div>Mysore Road, Bengaluru</div>
            <a href="tel:9845236513" className="block text-neutral-900 font-semibold mt-0.5">+91 98452 36513</a>
          </div>
        </div>
      )}
    </header>
  );
};
