import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { PageId } from '../types/autochronicle';
import { useData } from '../context/DataContext';
import { PWAInstallButton } from './PWAInstallButton';

interface NavbarProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
}

const NAV_LINKS: { id: PageId; label: string }[] = [
  { id: 'compare', label: 'Compare' },
  { id: 'history', label: 'History' },
  { id: 'countries', label: 'Countries' },
  { id: 'inflation', label: 'Inflation' },
  { id: 'catalogue', label: 'Catalogue' },
];

export const Navbar: React.FC<NavbarProps> = ({ currentPage, onNavigate }) => {
  const { user, isAdmin } = useData();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (page: PageId) => {
    onNavigate(page);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 h-16 bg-[#080C14]/92 backdrop-blur-md border-b border-white/[0.08]">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="font-editorial text-2xl font-semibold tracking-[0.14em] text-[#F8FAFC] hover:text-[#E5C567] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#D4AF37]"
        >
          AUTOCHRONICLE
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_LINKS.map((item) => {
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#D4AF37] ${
                  active
                    ? 'text-[#E5C567]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute left-0 right-0 -bottom-[21px] h-[2px] bg-[#D4AF37]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action + Mobile Menu Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleNav('admin')}
            className={`px-4 py-2 text-xs font-semibold tracking-wide rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#D4AF37] ${
              currentPage === 'admin'
                ? 'bg-[#E5C567] text-[#080C14]'
                : 'bg-[#D4AF37] text-[#080C14] hover:bg-[#E5C567]'
            }`}
          >
            {isAdmin ? 'Admin Console' : user ? 'Account' : 'Admin Sign In'}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden p-2.5 text-slate-300 hover:text-white rounded-md border border-white/10 cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-[#0E1420] border-b border-white/10 px-4 py-4 space-y-1">
          <button
            type="button"
            onClick={() => handleNav('home')}
            className={`block w-full text-left px-3 py-2.5 text-sm font-medium rounded-md ${
              currentPage === 'home' ? 'text-[#E5C567] bg-white/[0.04]' : 'text-slate-200'
            }`}
          >
            Home
          </button>
          {NAV_LINKS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`block w-full text-left px-3 py-2.5 text-sm font-medium rounded-md ${
                currentPage === item.id ? 'text-[#E5C567] bg-white/[0.04]' : 'text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
          <div className="pt-2 px-3">
            <PWAInstallButton variant="inline" />
          </div>
        </div>
      )}
    </header>
  );
};
