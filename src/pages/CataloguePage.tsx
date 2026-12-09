import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useData } from '../context/DataContext';
import { formatCurrency } from '../lib/analytics';
import { CarBodyStyle, PageId } from '../types/autochronicle';
import { CarImage } from '../components/CarImage';
import { HomeNavigationSelection } from './HomePage';

interface CataloguePageProps {
  initialSelection?: HomeNavigationSelection;
  onNavigate: (page: PageId, selection?: HomeNavigationSelection) => void;
}

const BODY_STYLES: ('All' | CarBodyStyle)[] = [
  'All',
  'Sedan',
  'SUV',
  'Hatchback',
  'Coupe',
  'Electric Fastback',
];

export const CataloguePage: React.FC<CataloguePageProps> = ({
  initialSelection,
  onNavigate,
}) => {
  const { dataset } = useData();
  const [search, setSearch] = useState('');
  const [selectedMfrId, setSelectedMfrId] = useState<string>(
    initialSelection?.manufacturerId || 'all'
  );
  const [bodyStyle, setBodyStyle] = useState<'All' | CarBodyStyle>('All');

  const catalogItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dataset.carModels
      .map((model) => {
        const manufacturer = dataset.manufacturers.find(
          (m) => m.id === model.manufacturerId
        );
        const variants = dataset.carVariants.filter((v) => v.modelId === model.id);
        const records = dataset.priceRecords.filter(
          (p) => p.modelId === model.id && p.dataQuality !== 'unavailable' && p.priceAmount > 0
        );
        const countryIds = Array.from(new Set(records.map((r) => r.countryId)));
        const years = records.map((r) => r.year).sort((a, b) => a - b);
        const latestRec = [...records].sort((a, b) => b.year - a.year)[0] ?? null;
        return {
          model,
          manufacturer,
          variants,
          recordsCount: records.length,
          countryIds,
          minYear: years[0] ?? model.launchYear,
          maxYear: years[years.length - 1] ?? 2024,
          latestRec,
        };
      })
      .filter((item) => {
        if (selectedMfrId !== 'all' && item.model.manufacturerId !== selectedMfrId) {
          return false;
        }
        if (bodyStyle !== 'All' && item.model.bodyStyle !== bodyStyle) {
          return false;
        }
        if (q) {
          const hay = `${item.manufacturer?.name ?? ''} ${item.model.name} ${
            item.model.bodyStyle
          } ${item.model.summary} ${item.variants.map((v) => v.name).join(' ')}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      });
  }, [dataset, search, selectedMfrId, bodyStyle]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-8">
        <p className="text-xs text-[#E5C567] font-medium mb-1.5">
          Global Manufacturer Directory
        </p>
        <h1 className="text-4xl font-semibold text-white mb-2">
          Car Database
        </h1>
        <p className="text-sm text-slate-400 max-w-2xl">
          Searchable catalog across Toyota, Honda, Hyundai, Maruti Suzuki, Volkswagen, BMW,
          Mercedes-Benz, Audi, Ford, Tesla, Nissan, Kia, and administrator-added marques.
        </p>
      </div>

      {/* Filter Bar */}
      <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-6 mb-8 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-7 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by marque, model, trim, or body style..."
              aria-label="Search automobile catalogue"
              className="w-full bg-[#0E1420] border border-white/12 rounded-md pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#D4AF37] focus:outline-none"
            />
          </div>

          <div className="md:col-span-5">
            <select
              value={selectedMfrId}
              onChange={(e) => setSelectedMfrId(e.target.value)}
              aria-label="Filter by manufacturer"
              className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3.5 py-2.5 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
            >
              <option value="all">
                All Manufacturers ({dataset.manufacturers.length})
              </option>
              {dataset.manufacturers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.countryOfOrigin})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/[0.06]">
          <span className="text-xs text-slate-400 mr-1">Body Style:</span>
          {BODY_STYLES.map((style) => (
            <button
              key={style}
              type="button"
              onClick={() => setBodyStyle(style)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                bodyStyle === style
                  ? 'bg-[#D4AF37] text-[#080C14]'
                  : 'bg-[#0E1420] text-slate-300 border border-white/10 hover:border-white/25'
              }`}
            >
              {style}
            </button>
          ))}
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-slate-400 mb-5">
        <span>
          Showing <span className="font-mono tabular-nums text-white">{catalogItems.length}</span>{' '}
          {catalogItems.length === 1 ? 'model' : 'models'}
        </span>
        {(search || selectedMfrId !== 'all' || bodyStyle !== 'All') && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setSelectedMfrId('all');
              setBodyStyle('All');
            }}
            className="text-[#E5C567] hover:underline cursor-pointer"
          >
            Reset Filters
          </button>
        )}
      </div>

      {/* Catalogue Grid */}
      {catalogItems.length === 0 ? (
        <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-12 text-center">
          <p className="text-base font-medium text-white mb-2">No matching vehicles found</p>
          <p className="text-xs text-slate-400 mb-4">
            Try clearing your search query or switching manufacturer filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setSelectedMfrId('all');
              setBodyStyle('All');
            }}
            className="px-4 py-2 text-xs font-semibold bg-[#D4AF37] text-[#080C14] rounded-md cursor-pointer"
          >
            Show All Models
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {catalogItems.map((item) => {
            const defaultVariant = item.variants[0];
            return (
              <div
                key={item.model.id}
                className="bg-[#121A29] border border-white/[0.08] rounded-lg overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#0E1420]">
                  <CarImage
                    imageKey={item.model.imageKey}
                    alt={`${item.manufacturer?.name ?? ''} ${item.model.name}`}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="p-6 flex-1 flex flex-col">
                  <p className="text-xs text-slate-400 mb-1.5">
                    {item.manufacturer?.name} · {item.model.bodyStyle} · Since{' '}
                    <span className="font-mono tabular-nums">{item.model.launchYear}</span>
                  </p>
                  <h2 className="text-2xl font-semibold text-white mb-2">
                    {item.model.name}
                  </h2>
                  <p className="text-xs text-slate-300 leading-relaxed mb-5">
                    {item.model.summary}
                  </p>

                  <div className="space-y-2 py-4 border-t border-white/[0.06] text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">Tracked Variants</span>
                      <span className="text-slate-200 truncate max-w-[200px]">
                        {item.variants.map((v) => v.name).join(', ') || 'Standard'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">Markets & Era Span</span>
                      <span className="font-mono tabular-nums text-slate-200">
                        {item.countryIds.join(', ') || '—'} · {item.minYear}–{item.maxYear}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">Latest Reference</span>
                      <span className="font-mono tabular-nums text-[#E5C567] font-medium">
                        {item.latestRec
                          ? `${formatCurrency(
                              item.latestRec.priceAmount,
                              item.latestRec.currencyCode
                            )} (${item.latestRec.countryId} ${item.latestRec.year})`
                          : 'No Record'}
                      </span>
                    </div>
                  </div>

                  <div className="mt-auto pt-4 border-t border-white/[0.06] grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate('compare', {
                          manufacturerId: item.model.manufacturerId,
                          modelId: item.model.id,
                          variantId: defaultVariant?.id,
                          countryA: item.countryIds[0] || 'US',
                          countryB: item.countryIds[1] || 'DE',
                          year: item.maxYear,
                        })
                      }
                      className="py-2 text-xs font-semibold bg-[#D4AF37] text-[#080C14] rounded-md hover:bg-[#E5C567] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Compare
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate('history', {
                          manufacturerId: item.model.manufacturerId,
                          modelId: item.model.id,
                          variantId: defaultVariant?.id,
                          countryA: item.countryIds[0] || 'US',
                        })
                      }
                      className="py-2 text-xs font-medium text-slate-200 bg-[#0E1420] border border-white/12 rounded-md hover:border-[#D4AF37]/60 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      History
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate('inflation', {
                          manufacturerId: item.model.manufacturerId,
                          modelId: item.model.id,
                          variantId: defaultVariant?.id,
                          countryA: item.countryIds[0] || 'US',
                        })
                      }
                      className="py-2 text-xs font-medium text-slate-200 bg-[#0E1420] border border-white/12 rounded-md hover:border-[#D4AF37]/60 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Inflation
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
