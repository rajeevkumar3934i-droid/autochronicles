import React, { useState } from 'react';
import { motion } from 'motion/react';
import { DataProvider, useData } from './context/DataContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { HomeNavigationSelection, HomePage } from './pages/HomePage';
import { ComparePage } from './pages/ComparePage';
import { HistoryPage } from './pages/HistoryPage';
import { CountryComparisonPage } from './pages/CountryComparisonPage';
import { InflationPage } from './pages/InflationPage';
import { CataloguePage } from './pages/CataloguePage';
import { AdminPage } from './pages/AdminPage';
import { PageId } from './types/autochronicle';

const AppShell: React.FC = () => {
  const { loading, error } = useData();
  const [currentPage, setCurrentPage] = useState<PageId>('home');
  const [selection, setSelection] = useState<HomeNavigationSelection | undefined>(undefined);

  const handleNavigate = (page: PageId, nextSelection?: HomeNavigationSelection) => {
    if (nextSelection) {
      setSelection(nextSelection);
    }
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#080C14] text-[#E5E7EB]">
      <Navbar currentPage={currentPage} onNavigate={(page) => handleNavigate(page)} />

      {error && (
        <div className="bg-amber-950/35 border-b border-amber-500/30 px-4 py-2.5 text-center text-xs text-amber-200">
          Firestore sync notice: displaying built-in DEMONSTRATION DATA while offline or awaiting
          database rules. ({error.slice(0, 120)})
        </div>
      )}

      <main className="flex-1">
        {loading && currentPage !== 'home' ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
            <div className="h-8 w-64 bg-white/[0.06] rounded animate-pulse mb-4" />
            <div className="h-4 w-96 bg-white/[0.04] rounded animate-pulse mb-10" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="h-64 bg-[#121A29] border border-white/[0.08] rounded-lg animate-pulse"
                />
              ))}
            </div>
          </div>
        ) : (
          <motion.div
            key={currentPage}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            {currentPage === 'home' && <HomePage onNavigate={handleNavigate} />}
            {currentPage === 'compare' && <ComparePage initialSelection={selection} />}
            {currentPage === 'history' && <HistoryPage initialSelection={selection} />}
            {currentPage === 'countries' && (
              <CountryComparisonPage
                initialSelection={selection}
                onNavigate={handleNavigate}
              />
            )}
            {currentPage === 'inflation' && <InflationPage initialSelection={selection} />}
            {currentPage === 'catalogue' && (
              <CataloguePage initialSelection={selection} onNavigate={handleNavigate} />
            )}
            {currentPage === 'admin' && <AdminPage />}
          </motion.div>
        )}
      </main>

      <footer className="border-t border-white/[0.08] bg-[#0B101A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <p className="font-editorial text-xl tracking-[0.14em] text-white mb-1">
              AUTOCHRONICLE
            </p>
            <p className="text-xs text-slate-400 max-w-md">
              Global historical automobile price intelligence. Era-matched FX conversions and CPI
              adjustments. Built-in sample records are explicitly labelled as DEMONSTRATION DATA.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-400">
            <button
              type="button"
              onClick={() => handleNavigate('compare')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Compare
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('history')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              History
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('countries')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Countries
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('inflation')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Inflation
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('catalogue')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Catalogue
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('admin')}
              className="hover:text-[#E5C567] transition-colors cursor-pointer"
            >
              Admin
            </button>
            <PWAInstallButton variant="inline" />
          </div>
        </div>
      </footer>

      <PWAInstallButton variant="floating" />
      <OfflineIndicator />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <DataProvider>
        <AppShell />
      </DataProvider>
    </ErrorBoundary>
  );
}
