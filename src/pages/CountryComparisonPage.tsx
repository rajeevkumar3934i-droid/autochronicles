import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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
  DATA_QUALITY_LABELS,
  PageId,
  PRICE_TYPE_LABELS,
} from '../types/autochronicle';
import { HomeNavigationSelection } from './HomePage';

interface CountryComparisonPageProps {
  initialSelection?: HomeNavigationSelection;
  onNavigate: (page: PageId, selection?: HomeNavigationSelection) => void;
}

const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'JPY', 'AUD', 'CAD', 'SGD'];

export const CountryComparisonPage: React.FC<CountryComparisonPageProps> = ({
  initialSelection,
  onNavigate,
}) => {
  const { dataset } = useData();

  const [manufacturerId, setManufacturerId] = useState(
    initialSelection?.manufacturerId || 'toyota'
  );
  const [modelId, setModelId] = useState(
    initialSelection?.modelId || 'toyota_corolla'
  );
  const [variantId, setVariantId] = useState(
    initialSelection?.variantId || 'corolla_base_sedan'
  );
  const [year, setYear] = useState<number>(initialSelection?.year || 2024);
  const [baseCurrency, setBaseCurrency] = useState('USD');
  const [selectedCountryIds, setSelectedCountryIds] = useState<string[]>(() =>
    dataset.countries.map((c) => c.id)
  );

  // Sync if new countries are added via Admin
  useEffect(() => {
    setSelectedCountryIds((prev) => {
      const existing = new Set(prev);
      const added = dataset.countries
        .filter((c) => !existing.has(c.id))
        .map((c) => c.id);
      return added.length > 0 ? [...prev, ...added] : prev;
    });
  }, [dataset.countries]);

  const modelsForMfr = useMemo(
    () => dataset.carModels.filter((m) => m.manufacturerId === manufacturerId),
    [dataset.carModels, manufacturerId]
  );

  const variantsForModel = useMemo(
    () => dataset.carVariants.filter((v) => v.modelId === modelId),
    [dataset.carVariants, modelId]
  );

  useEffect(() => {
    if (modelsForMfr.length > 0 && !modelsForMfr.some((m) => m.id === modelId)) {
      setModelId(modelsForMfr[0].id);
    }
  }, [modelsForMfr, modelId]);

  useEffect(() => {
    if (variantsForModel.length > 0 && !variantsForModel.some((v) => v.id === variantId)) {
      setVariantId(variantsForModel[0].id);
    }
  }, [variantsForModel, variantId]);

  const availableYears = useMemo(() => {
    const s = new Set<number>();
    dataset.priceRecords
      .filter((p) => p.modelId === modelId && p.variantId === variantId)
      .forEach((p) => s.add(p.year));
    const arr = Array.from(s).sort((a, b) => b - a);
    return arr.length > 0 ? arr : [2024, 2020];
  }, [dataset.priceRecords, modelId, variantId]);

  useEffect(() => {
    if (availableYears.length > 0 && !availableYears.includes(year)) {
      setYear(availableYears[0]);
    }
  }, [availableYears, year]);

  const toggleCountry = (id: string) => {
    setSelectedCountryIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const rows = useMemo(() => {
    const filtered = dataset.countries
      .filter((c) => selectedCountryIds.includes(c.id))
      .map((country) => {
        const record = dataset.priceRecords.find(
          (p) =>
            p.modelId === modelId &&
            p.variantId === variantId &&
            p.countryId === country.id &&
            p.year === year
        );
        const conv =
          record && record.dataQuality !== 'unavailable'
            ? convertHistoricalCurrency(
                record.priceAmount,
                record.currencyCode,
                baseCurrency,
                year,
                dataset.exchangeRates
              )
            : null;
        return {
          country,
          record: record ?? null,
          convertedAmount:
            conv && !conv.isUnavailable && conv.amount !== null
              ? Math.round(conv.amount)
              : null,
          fxUnavailable: Boolean(conv?.isUnavailable),
        };
      });

    return filtered.sort((a, b) => {
      if (a.convertedAmount === null && b.convertedAmount === null) return 0;
      if (a.convertedAmount === null) return 1;
      if (b.convertedAmount === null) return -1;
      return a.convertedAmount - b.convertedAmount;
    });
  }, [
    dataset.countries,
    dataset.priceRecords,
    dataset.exchangeRates,
    selectedCountryIds,
    modelId,
    variantId,
    year,
    baseCurrency,
  ]);

  const chartData = useMemo(
    () =>
      rows
        .filter((r) => r.convertedAmount !== null && r.record)
        .map((r) => ({
          countryCode: r.country.code,
          countryName: r.country.name,
          convertedAmount: r.convertedAmount!,
          priceType: r.record!.priceType,
          localFormatted: formatCurrency(r.record!.priceAmount, r.record!.currencyCode),
        })),
    [rows]
  );

  const hasMixedPriceTypes = useMemo(() => {
    const types = new Set(chartData.map((d) => d.priceType));
    return types.size > 1;
  }, [chartData]);

  const lowestMarket = chartData[0] ?? null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-8">
        <p className="text-xs text-[#E5C567] font-medium mb-1.5">
          Global Market Parity Index
        </p>
        <h1 className="text-4xl font-semibold text-white mb-2">
          Country Comparison
        </h1>
        <p className="text-sm text-slate-400 max-w-2xl">
          Benchmark the same automobile across global markets in a selected year, highlighting
          tariff premiums, VAT/GST inclusion, and era-matched exchange rate spreads.
        </p>
      </div>

      {/* Filters */}
      <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-6 mb-8 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <label className="block">
            <span className="block text-xs text-slate-400 mb-1.5">Manufacturer</span>
            <select
              value={manufacturerId}
              onChange={(e) => setManufacturerId(e.target.value)}
              className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2.5 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
            >
              {dataset.manufacturers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-xs text-slate-400 mb-1.5">Model</span>
            <select
              value={modelId}
              onChange={(e) => setModelId(e.target.value)}
              className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2.5 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
            >
              {modelsForMfr.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-xs text-slate-400 mb-1.5">Variant</span>
            <select
              value={variantId}
              onChange={(e) => setVariantId(e.target.value)}
              className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2.5 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
            >
              {variantsForModel.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-xs text-slate-400 mb-1.5">Year</span>
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2.5 text-sm font-mono tabular-nums text-white focus:border-[#D4AF37] focus:outline-none"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-xs text-slate-400 mb-1.5">Comparison Currency</span>
            <select
              value={baseCurrency}
              onChange={(e) => setBaseCurrency(e.target.value)}
              className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2.5 text-sm font-mono text-white focus:border-[#D4AF37] focus:outline-none"
            >
              {CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Country Filter Buttons */}
        <div className="pt-4 border-t border-white/[0.06]">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs text-slate-400">Included Countries</span>
            <div className="flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => setSelectedCountryIds(dataset.countries.map((c) => c.id))}
                className="text-[#E5C567] hover:underline cursor-pointer"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={() => setSelectedCountryIds([])}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {dataset.countries.map((c) => {
              const active = selectedCountryIds.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleCountry(c.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#D4AF37]/15 border-[#D4AF37]/60 text-[#E5C567]'
                      : 'bg-[#0E1420] border-white/10 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {active && <Check className="w-3 h-3" />}
                  {c.name} ({c.currencyCode})
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mixed Price Basis Warning */}
      {hasMixedPriceTypes && (
        <div
          role="alert"
          className="mb-8 bg-amber-950/35 border border-amber-500/40 rounded-lg p-5 flex items-start gap-3.5"
        >
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-amber-200 mb-1">
              Mixed Pricing Conventions Plotted
            </p>
            <p className="text-xs text-amber-100/80 leading-relaxed">
              This global comparison includes both Ex-Showroom / Base MSRP markets (champagne gold
              bars) and On-Road markets such as the UK or Singapore (silver-blue bars). Always
              account for VAT, road taxes, and quota certificates when interpreting cross-border
              spreads.
            </p>
          </div>
        </div>
      )}

      {/* Global Bar Chart */}
      <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-6 sm:p-8 mb-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-6">
          <div>
            <h2 className="text-2xl font-semibold text-white">
              Global Price Comparison Chart ({year} · {baseCurrency})
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Converted strictly using {year} historical annual average FX rates. Sorted lowest to
              highest.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 bg-[#D4AF37] inline-block rounded-xs" />
              Ex-Showroom / Base MSRP
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 bg-[#94A3B8] inline-block rounded-xs" />
              On-Road (Inc. Taxes/Reg.)
            </span>
          </div>
        </div>

        {chartData.length === 0 ? (
          <div className="h-[260px] flex items-center justify-center text-sm text-slate-400">
            No comparable market records with available {year} historical FX rates for this
            selection.
          </div>
        ) : (
          <div className="h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
                <XAxis
                  dataKey="countryName"
                  stroke="#94A3B8"
                  tick={{ fill: '#CBD5E1', fontSize: 12 }}
                />
                <YAxis
                  stroke="#94A3B8"
                  tick={{ fill: '#94A3B8', fontSize: 12 }}
                  tickFormatter={(val: number) =>
                    val >= 1_000_000
                      ? `${(val / 1_000_000).toFixed(1)}M`
                      : val >= 1_000
                      ? `${Math.round(val / 1000)}k`
                      : String(val)
                  }
                />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  contentStyle={{
                    backgroundColor: '#0E1420',
                    border: '1px solid rgba(255,255,255,0.14)',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#F8FAFC',
                  }}
                  formatter={(value: unknown) => [
                    formatCurrency(Number(value), baseCurrency),
                    `Era-Matched (${baseCurrency})`,
                  ]}
                />
                <Bar dataKey="convertedAmount" radius={[4, 4, 0, 0]} maxBarSize={56}>
                  {chartData.map((entry) => (
                    <Cell
                      key={entry.countryCode}
                      fill={entry.priceType === 'on_road' ? '#94A3B8' : '#D4AF37'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Global Ranking Table */}
      <div className="bg-[#121A29] border border-white/[0.08] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <h3 className="text-base font-semibold text-white">Market Breakdown</h3>
          <span className="text-xs text-slate-400">
            Click any country pair to launch bilateral audit
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-white/[0.08] text-xs text-slate-400 bg-[#0E1420]/70">
                <th className="py-3.5 px-6 font-medium">Country</th>
                <th className="py-3.5 px-6 font-medium text-right">Local Price</th>
                <th className="py-3.5 px-6 font-medium text-right">
                  Converted ({baseCurrency})
                </th>
                <th className="py-3.5 px-6 font-medium text-right">vs. Lowest</th>
                <th className="py-3.5 px-6 font-medium">Price Basis & Quality</th>
                <th className="py-3.5 px-6 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs sm:text-sm">
              {rows.map((row) => {
                const diffVsLowest =
                  lowestMarket &&
                  row.convertedAmount !== null &&
                  lowestMarket.convertedAmount > 0
                    ? ((row.convertedAmount - lowestMarket.convertedAmount) /
                        lowestMarket.convertedAmount) *
                      100
                    : null;

                return (
                  <tr key={row.country.id} className="hover:bg-white/[0.02]">
                    <td className="py-3.5 px-6">
                      <p className="font-medium text-white">{row.country.name}</p>
                      <p className="text-xs text-slate-400">{row.country.region}</p>
                    </td>
                    <td className="py-3.5 px-6 font-mono tabular-nums text-right text-white">
                      {!row.record
                        ? 'No Record'
                        : row.record.dataQuality === 'unavailable'
                        ? 'Unavailable'
                        : formatCurrency(row.record.priceAmount, row.record.currencyCode)}
                    </td>
                    <td className="py-3.5 px-6 font-mono tabular-nums text-right text-[#E5C567]">
                      {row.convertedAmount !== null
                        ? formatCurrency(row.convertedAmount, baseCurrency)
                        : row.fxUnavailable
                        ? 'FX Unavailable'
                        : '—'}
                    </td>
                    <td className="py-3.5 px-6 font-mono tabular-nums text-right text-slate-300">
                      {diffVsLowest === null
                        ? '—'
                        : diffVsLowest === 0
                        ? 'Baseline'
                        : formatSignedPct(diffVsLowest)}
                    </td>
                    <td className="py-3.5 px-6 text-xs text-slate-300">
                      {row.record ? (
                        <>
                          {PRICE_TYPE_LABELS[row.record.priceType]} ·{' '}
                          {DATA_QUALITY_LABELS[row.record.dataQuality]} ·{' '}
                          {row.record.isDemoData ? 'DEMO' : 'LIVE'}
                        </>
                      ) : (
                        <span className="text-slate-500">Not logged for {year}</span>
                      )}
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      {lowestMarket && row.country.code !== lowestMarket.countryCode && row.record ? (
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate('compare', {
                              manufacturerId,
                              modelId,
                              variantId,
                              countryA: lowestMarket.countryCode,
                              countryB: row.country.id,
                              year,
                            })
                          }
                          className="text-xs font-medium text-[#E5C567] hover:underline cursor-pointer whitespace-nowrap"
                        >
                          Compare vs {lowestMarket.countryCode}
                        </button>
                      ) : (
                        <span className="text-xs text-slate-500">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
