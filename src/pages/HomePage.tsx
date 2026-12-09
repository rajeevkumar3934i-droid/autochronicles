import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Globe,
  Search,
  TrendingUp,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useData } from '../context/DataContext';
import {
  convertHistoricalCurrency,
  formatCurrency,
  formatSignedPct,
} from '../lib/analytics';
import {
  CAR_IMAGE_MAP,
  PageId,
  PRICE_TYPE_LABELS,
} from '../types/autochronicle';
import { CarImage } from '../components/CarImage';

export interface HomeNavigationSelection {
  manufacturerId?: string;
  modelId?: string;
  variantId?: string;
  countryA?: string;
  countryB?: string;
  year?: number;
}

interface HomePageProps {
  onNavigate: (page: PageId, selection?: HomeNavigationSelection) => void;
}

const FEATURED_COMPARISONS = [
  {
    id: 'feat_corolla_us_sg',
    title: 'Toyota Corolla · US vs. Singapore',
    manufacturerId: 'toyota',
    modelId: 'toyota_corolla',
    variantId: 'corolla_base_sedan',
    countryA: 'US',
    countryB: 'SG',
    year: 2024,
    imageKey: 'heritage' as const,
    note: 'Illustrates Base MSRP vs. On-Road COE quota taxation.',
  },
  {
    id: 'feat_bmw3_de_in',
    title: 'BMW 3 Series · Germany vs. India',
    manufacturerId: 'bmw',
    modelId: 'bmw_3series',
    variantId: 'bmw_320i_330i',
    countryA: 'DE',
    countryB: 'IN',
    year: 2024,
    imageKey: 'executive' as const,
    note: 'Contrasts domestic German retail against Indian luxury CKD taxation.',
  },
  {
    id: 'feat_model3_us_gb',
    title: 'Tesla Model 3 · US vs. United Kingdom',
    manufacturerId: 'tesla',
    modelId: 'tesla_model3',
    variantId: 'model3_rwd',
    countryA: 'US',
    countryB: 'GB',
    year: 2024,
    imageKey: 'electric' as const,
    note: 'Tracks EV direct-sales parity across Base MSRP and UK On-The-Road.',
  },
];

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  const { dataset, liveCounts } = useData();
  const [searchQuery, setSearchQuery] = useState('');

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return dataset.carModels
      .map((model) => {
        const mfr = dataset.manufacturers.find((m) => m.id === model.manufacturerId);
        const variant = dataset.carVariants.find((v) => v.modelId === model.id);
        return { model, mfr, variant };
      })
      .filter(({ model, mfr }) => {
        const hay = `${mfr?.name ?? ''} ${model.name} ${model.bodyStyle}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 6);
  }, [dataset.carModels, dataset.manufacturers, dataset.carVariants, searchQuery]);

  // Indexed multi-decade trend series (Base 2005 = 100 in local currency) for Latest Price Trends
  const trendData = useMemo(() => {
    const years = [2005, 2010, 2015, 2020, 2024, 2025];
    const getPrice = (modelId: string, countryId: string, year: number) =>
      dataset.priceRecords.find(
        (p) =>
          p.modelId === modelId &&
          p.countryId === countryId &&
          p.year === year &&
          p.dataQuality !== 'unavailable'
      )?.priceAmount ?? null;

    const corollaBase = getPrice('toyota_corolla', 'US', 2005) ?? 15280;
    const bmwBase = getPrice('bmw_3series', 'US', 2005) ?? 34900;
    const swiftBase = getPrice('maruti_swift', 'IN', 2005) ?? 489000;

    return years.map((year) => {
      const c = getPrice('toyota_corolla', 'US', year);
      const b = getPrice('bmw_3series', 'US', year);
      const s = getPrice('maruti_swift', 'IN', year);
      return {
        year: String(year),
        corollaIdx: c ? Number(((c / corollaBase) * 100).toFixed(1)) : null,
        bmwIdx: b ? Number(((b / bmwBase) * 100).toFixed(1)) : null,
        swiftIdx: s ? Number(((s / swiftBase) * 100).toFixed(1)) : null,
      };
    });
  }, [dataset.priceRecords]);

  const featuredCards = useMemo(() => {
    return FEATURED_COMPARISONS.map((fc) => {
      const recA = dataset.priceRecords.find(
        (p) =>
          p.modelId === fc.modelId &&
          p.variantId === fc.variantId &&
          p.countryId === fc.countryA &&
          p.year === fc.year
      );
      const recB = dataset.priceRecords.find(
        (p) =>
          p.modelId === fc.modelId &&
          p.variantId === fc.variantId &&
          p.countryId === fc.countryB &&
          p.year === fc.year
      );
      const convA = recA
        ? convertHistoricalCurrency(
            recA.priceAmount,
            recA.currencyCode,
            'USD',
            fc.year,
            dataset.exchangeRates
          )
        : null;
      const convB = recB
        ? convertHistoricalCurrency(
            recB.priceAmount,
            recB.currencyCode,
            'USD',
            fc.year,
            dataset.exchangeRates
          )
        : null;
      const pctDiff =
        convA?.amount && convB?.amount
          ? ((convB.amount - convA.amount) / convA.amount) * 100
          : null;

      return { ...fc, recA, recB, convA, convB, pctDiff };
    });
  }, [dataset.exchangeRates, dataset.priceRecords]);

  return (
    <div className="pb-20">
      {/* HERO SECTION */}
      <section className="relative overflow-hidden border-b border-white/[0.08]">
        <div className="absolute inset-0">
          <img
            src={CAR_IMAGE_MAP.hero}
            alt="Luxury grand tourer coupe inside a dark architectural gallery"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center opacity-70"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#080C14] via-[#080C14]/82 to-[#080C14]/35" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#080C14] via-transparent to-[#080C14]/50" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-[0.2em] text-[#E5C567] mb-4">
              Global Automotive Pricing Archive · Era-Matched FX & CPI
            </p>
            <h1 className="font-editorial text-[clamp(2.5rem,4.6vw,4.25rem)] font-semibold leading-[1.06] text-white mb-6">
              Every Car. Every Country. Every Era.
            </h1>
            <p className="text-base sm:text-lg text-slate-300 leading-relaxed mb-8 max-w-xl">
              Compare historical and current automobile prices across global markets with
              era-matched currency conversion, tax-basis transparency, and country-level CPI
              inflation analysis.
            </p>

            {/* Search Bar for Car Manufacturer and Model */}
            <div className="relative mb-6">
              <div className="flex items-center bg-[#0E1420]/95 border border-white/15 rounded-lg focus-within:border-[#D4AF37] transition-colors">
                <Search className="w-5 h-5 text-slate-400 ml-4 shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search manufacturer or model (e.g., Toyota Corolla, BMW 3 Series, Tesla)..."
                  aria-label="Search car manufacturer and model"
                  className="w-full bg-transparent px-3.5 py-3.5 text-sm text-white placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => onNavigate('compare')}
                  className="mr-2 px-4 py-2 text-xs font-semibold bg-[#D4AF37] text-[#080C14] rounded-md hover:bg-[#E5C567] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Compare Now
                </button>
              </div>

              {searchResults.length > 0 && (
                <div className="absolute left-0 right-0 mt-2 bg-[#121A29] border border-white/15 rounded-lg shadow-2xl overflow-hidden z-30">
                  {searchResults.map(({ model, mfr, variant }) => (
                    <div
                      key={model.id}
                      className="flex items-center justify-between gap-4 px-4 py-3 border-b border-white/[0.06] last:border-b-0 hover:bg-white/[0.04] transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white truncate">
                          {mfr?.name} {model.name}
                        </p>
                        <p className="text-xs text-slate-400">
                          {model.bodyStyle} · Since {model.launchYear}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate('compare', {
                              manufacturerId: model.manufacturerId,
                              modelId: model.id,
                              variantId: variant?.id,
                            })
                          }
                          className="px-3 py-1.5 text-xs font-medium text-[#E5C567] hover:bg-white/[0.06] rounded cursor-pointer whitespace-nowrap"
                        >
                          Compare
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate('history', {
                              manufacturerId: model.manufacturerId,
                              modelId: model.id,
                              variantId: variant?.id,
                            })
                          }
                          className="px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/[0.06] rounded cursor-pointer whitespace-nowrap"
                        >
                          History
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Quick Country Selection */}
            <div>
              <p className="text-xs text-slate-400 mb-2.5">
                Quick country market entry
              </p>
              <div className="flex flex-wrap gap-2">
                {dataset.countries.map((country) => (
                  <button
                    key={country.id}
                    type="button"
                    onClick={() => onNavigate('countries', { countryA: country.id })}
                    className="px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#121A29]/90 border border-white/10 rounded-md hover:border-[#D4AF37]/60 hover:text-[#E5C567] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {country.name} · {country.currencyCode}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* DATA INTEGRITY & DEMONSTRATION NOTICE STRIP */}
      <section className="border-b border-white/[0.08] bg-[#0E1420]/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-300">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-semibold text-[#E5C567]">DEMONSTRATION DATA ACTIVE</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>
              Built-in multi-era sample records are explicitly labelled for demonstration alongside{' '}
              <span className="font-mono tabular-nums text-white">{liveCounts.totalLive}</span> live
              Firestore entries.
            </span>
          </div>
          <div className="flex items-center gap-4 font-mono tabular-nums text-slate-400 shrink-0">
            <span>{dataset.manufacturers.length} Marques</span>
            <span>/</span>
            <span>{dataset.countries.length} Countries</span>
            <span>/</span>
            <span>{dataset.priceRecords.length} Records</span>
          </div>
        </div>
      </section>

      {/* FEATURED CAR COMPARISONS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs text-[#E5C567] font-medium mb-1.5">
              Cross-Market Benchmarks
            </p>
            <h2 className="text-3xl sm:text-4xl font-semibold text-white">
              Featured Car Comparisons
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('compare')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#E5C567] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Open Full Comparator
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {featuredCards.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() =>
                onNavigate('compare', {
                  manufacturerId: card.manufacturerId,
                  modelId: card.modelId,
                  variantId: card.variantId,
                  countryA: card.countryA,
                  countryB: card.countryB,
                  year: card.year,
                })
              }
              className="group text-left bg-[#121A29] border border-white/[0.08] rounded-lg overflow-hidden hover:border-[#D4AF37]/50 transition-colors flex flex-col cursor-pointer"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#0E1420]">
                <CarImage
                  imageKey={card.imageKey}
                  alt={card.title}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="p-6 flex-1 flex flex-col">
                <p className="text-xs text-slate-400 mb-2">
                  {card.year} · Demonstration Data
                </p>
                <h3 className="text-lg font-semibold text-white group-hover:text-[#E5C567] transition-colors mb-2">
                  {card.title}
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed mb-5">
                  {card.note}
                </p>

                <div className="mt-auto pt-4 border-t border-white/[0.08] space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">
                      {card.countryA} ({card.recA ? PRICE_TYPE_LABELS[card.recA.priceType].split(' ')[0] : '—'})
                    </span>
                    <span className="font-mono tabular-nums text-white font-medium">
                      {card.recA ? formatCurrency(card.recA.priceAmount, card.recA.currencyCode) : 'N/A'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">
                      {card.countryB} ({card.recB ? PRICE_TYPE_LABELS[card.recB.priceType].split(' ')[0] : '—'})
                    </span>
                    <span className="font-mono tabular-nums text-white font-medium">
                      {card.recB ? formatCurrency(card.recB.priceAmount, card.recB.currencyCode) : 'N/A'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                    <span className="text-slate-400">Era-Matched USD Spread</span>
                    <span className="font-mono tabular-nums font-semibold text-[#E5C567]">
                      {card.pctDiff !== null ? formatSignedPct(card.pctDiff) : 'Unavailable'}
                    </span>
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* LATEST PRICE TRENDS CHART */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20">
        <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-6 sm:p-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#E5C567] font-medium mb-1.5">
                <TrendingUp className="w-4 h-4" />
                <span>20-Year Nominal Price Trajectory (Index: 2005 = 100)</span>
              </div>
              <h2 className="text-3xl font-semibold text-white">
                Latest Historical Price Trends
              </h2>
              <p className="text-sm text-slate-400 mt-1.5 max-w-2xl">
                Indexed local-currency progression comparing Toyota Corolla (US), BMW 3 Series (US),
                and Maruti Suzuki Swift (India) across two decades. Demonstration Data.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="px-4 py-2 text-xs font-semibold text-[#080C14] bg-[#D4AF37] rounded-md hover:bg-[#E5C567] transition-colors cursor-pointer whitespace-nowrap"
              >
                Explore Price Tracker
              </button>
              <button
                type="button"
                onClick={() => onNavigate('inflation')}
                className="px-4 py-2 text-xs font-medium text-slate-200 border border-white/15 rounded-md hover:border-[#D4AF37]/60 transition-colors cursor-pointer whitespace-nowrap"
              >
                Inflation Analysis
              </button>
            </div>
          </div>

          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
                <XAxis
                  dataKey="year"
                  stroke="#94A3B8"
                  tick={{ fill: '#94A3B8', fontSize: 12 }}
                />
                <YAxis
                  stroke="#94A3B8"
                  tick={{ fill: '#94A3B8', fontSize: 12 }}
                  domain={[95, 185]}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0E1420',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#F8FAFC',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="swiftIdx"
                  name="Maruti Suzuki Swift (IN)"
                  stroke="#D4AF37"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#D4AF37' }}
                />
                <Line
                  type="monotone"
                  dataKey="corollaIdx"
                  name="Toyota Corolla (US)"
                  stroke="#CBD5E1"
                  strokeWidth={2}
                  dot={{ r: 4, fill: '#CBD5E1' }}
                />
                <Line
                  type="monotone"
                  dataKey="bmwIdx"
                  name="BMW 3 Series (US)"
                  stroke="#60A5FA"
                  strokeWidth={2}
                  dot={{ r: 4, fill: '#60A5FA' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-5 pt-4 border-t border-white/[0.06] flex flex-wrap items-center gap-6 text-xs text-slate-400">
            <span className="flex items-center gap-2">
              <span className="w-3 h-0.5 bg-[#D4AF37] inline-block" />
              Maruti Suzuki Swift (India · Ex-Showroom INR)
            </span>
            <span className="flex items-center gap-2">
              <span className="w-3 h-0.5 bg-[#CBD5E1] inline-block" />
              Toyota Corolla (US · Base MSRP USD)
            </span>
            <span className="flex items-center gap-2">
              <span className="w-3 h-0.5 bg-[#60A5FA] inline-block" />
              BMW 3 Series (US · Base MSRP USD)
            </span>
          </div>
        </div>
      </section>

      {/* POPULAR AUTOMOBILE MANUFACTURERS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs text-[#E5C567] font-medium mb-1.5">
              Indexed Global Catalogue
            </p>
            <h2 className="text-3xl sm:text-4xl font-semibold text-white">
              Popular Automobile Manufacturers
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('catalogue')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#E5C567] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Browse Full Database
            <Globe className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {dataset.manufacturers.map((mfr) => {
            const modelsCount = dataset.carModels.filter(
              (m) => m.manufacturerId === mfr.id
            ).length;
            const recordsCount = dataset.priceRecords.filter(
              (p) => p.manufacturerId === mfr.id
            ).length;

            return (
              <button
                key={mfr.id}
                type="button"
                onClick={() => onNavigate('catalogue', { manufacturerId: mfr.id })}
                className="group text-left bg-[#121A29] border border-white/[0.08] rounded-lg p-5 hover:border-[#D4AF37]/50 transition-colors cursor-pointer"
              >
                <div className="flex items-baseline justify-between gap-2 mb-2">
                  <h3 className="text-base font-semibold text-white group-hover:text-[#E5C567] transition-colors">
                    {mfr.name}
                  </h3>
                  <span className="font-mono tabular-nums text-xs text-slate-400">
                    Est. {mfr.foundedYear}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mb-3">
                  {mfr.countryOfOrigin} · {mfr.segment}
                </p>
                <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed mb-4">
                  {mfr.description}
                </p>
                <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs font-mono tabular-nums text-slate-400">
                  <span>{modelsCount} {modelsCount === 1 ? 'Model' : 'Models'}</span>
                  <span>{recordsCount} Price Records</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
