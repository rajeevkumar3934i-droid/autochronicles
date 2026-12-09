import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink } from 'lucide-react';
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
  DATA_QUALITY_LABELS,
  PRICE_TYPE_LABELS,
} from '../types/autochronicle';
import { HomeNavigationSelection } from './HomePage';

interface HistoryPageProps {
  initialSelection?: HomeNavigationSelection;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({ initialSelection }) => {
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
  const [countryId, setCountryId] = useState(initialSelection?.countryA || 'US');
  const [displayMode, setDisplayMode] = useState<'local' | 'usd'>('local');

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

  const countriesWithHistory = useMemo(() => {
    const ids = new Set(
      dataset.priceRecords
        .filter((p) => p.modelId === modelId && p.variantId === variantId)
        .map((p) => p.countryId)
    );
    const list = dataset.countries.filter((c) => ids.has(c.id));
    return list.length > 0 ? list : dataset.countries;
  }, [dataset.countries, dataset.priceRecords, modelId, variantId]);

  useEffect(() => {
    if (
      countriesWithHistory.length > 0 &&
      !countriesWithHistory.some((c) => c.id === countryId)
    ) {
      setCountryId(countriesWithHistory[0].id);
    }
  }, [countriesWithHistory, countryId]);

  const records = useMemo(() => {
    return dataset.priceRecords
      .filter(
        (p) =>
          p.modelId === modelId &&
          p.variantId === variantId &&
          p.countryId === countryId
      )
      .sort((a, b) => a.year - b.year);
  }, [dataset.priceRecords, modelId, variantId, countryId]);

  const validRecords = useMemo(
    () => records.filter((r) => r.dataQuality !== 'unavailable' && r.priceAmount > 0),
    [records]
  );

  const selectedCountry = dataset.countries.find((c) => c.id === countryId);
  const selectedMfr = dataset.manufacturers.find((m) => m.id === manufacturerId);
  const selectedModel = dataset.carModels.find((m) => m.id === modelId);

  const enrichedSeries = useMemo(() => {
    return validRecords.map((rec, idx) => {
      const prev = idx > 0 ? validRecords[idx - 1] : null;
      const periodDelta = prev ? rec.priceAmount - prev.priceAmount : null;
      const periodPct =
        prev && prev.priceAmount > 0
          ? ((rec.priceAmount - prev.priceAmount) / prev.priceAmount) * 100
          : null;
      const usdConv = convertHistoricalCurrency(
        rec.priceAmount,
        rec.currencyCode,
        'USD',
        rec.year,
        dataset.exchangeRates
      );
      return {
        ...rec,
        yearLabel: String(rec.year),
        periodDelta,
        periodPct,
        usdAmount: usdConv.isUnavailable ? null : Math.round(usdConv.amount ?? 0),
        usdUnavailable: usdConv.isUnavailable,
      };
    });
  }, [validRecords, dataset.exchangeRates]);

  const summary = useMemo(() => {
    if (validRecords.length < 1) return null;
    const first = validRecords[0];
    const last = validRecords[validRecords.length - 1];
    const totalDelta = last.priceAmount - first.priceAmount;
    const totalPct =
      first.priceAmount > 0 ? (totalDelta / first.priceAmount) * 100 : 0;
    const yearsSpan = Math.max(1, last.year - first.year);
    const cagr =
      validRecords.length > 1 && first.priceAmount > 0
        ? (Math.pow(last.priceAmount / first.priceAmount, 1 / yearsSpan) - 1) * 100
        : null;
    return { first, last, totalDelta, totalPct, yearsSpan, cagr };
  }, [validRecords]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-8">
        <p className="text-xs text-[#E5C567] font-medium mb-1.5">
          Multi-Decade Longitudinal Ledger
        </p>
        <h1 className="text-4xl font-semibold text-white mb-2">
          Historical Price Tracker
        </h1>
        <p className="text-sm text-slate-400 max-w-2xl">
          Inspect how an automobile’s retail price has evolved over decades in local currency or
          era-matched USD equivalents, with period-by-period percentage increases.
        </p>
      </div>

      {/* Controls */}
      <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-6 mb-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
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
            <span className="block text-xs text-slate-400 mb-1.5">Country Market</span>
            <select
              value={countryId}
              onChange={(e) => setCountryId(e.target.value)}
              className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2.5 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
            >
              {countriesWithHistory.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.currencyCode})
                </option>
              ))}
            </select>
          </label>

          <div>
            <span className="block text-xs text-slate-400 mb-1.5">Chart Series</span>
            <div className="flex bg-[#0E1420] border border-white/12 rounded-md p-1">
              <button
                type="button"
                onClick={() => setDisplayMode('local')}
                className={`flex-1 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  displayMode === 'local'
                    ? 'bg-[#D4AF37] text-[#080C14]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Local ({selectedCountry?.currencyCode})
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode('usd')}
                className={`flex-1 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  displayMode === 'usd'
                    ? 'bg-[#D4AF37] text-[#080C14]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Era USD
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Summary Row */}
      {summary ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-5">
            <p className="text-xs text-slate-400 mb-1">
              Earliest Recorded ({summary.first.year})
            </p>
            <p className="text-2xl font-mono tabular-nums font-semibold text-white">
              {formatCurrency(summary.first.priceAmount, summary.first.currencyCode)}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {PRICE_TYPE_LABELS[summary.first.priceType]}
            </p>
          </div>

          <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-5">
            <p className="text-xs text-slate-400 mb-1">
              Latest Recorded ({summary.last.year})
            </p>
            <p className="text-2xl font-mono tabular-nums font-semibold text-[#E5C567]">
              {formatCurrency(summary.last.priceAmount, summary.last.currencyCode)}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {DATA_QUALITY_LABELS[summary.last.dataQuality]}
            </p>
          </div>

          <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-5">
            <p className="text-xs text-slate-400 mb-1">
              Cumulative Change ({summary.first.year}–{summary.last.year})
            </p>
            <p className="text-2xl font-mono tabular-nums font-semibold text-white">
              {formatSignedPct(summary.totalPct)}
            </p>
            <p className="text-xs font-mono tabular-nums text-slate-400 mt-1">
              {summary.totalDelta >= 0 ? '+' : ''}
              {formatCurrency(summary.totalDelta, summary.first.currencyCode)}
            </p>
          </div>

          <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-5">
            <p className="text-xs text-slate-400 mb-1">Annualized Growth (CAGR)</p>
            <p className="text-2xl font-mono tabular-nums font-semibold text-white">
              {summary.cagr !== null ? `${summary.cagr.toFixed(2)}%` : 'Single Point'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Across {validRecords.length} recorded era points
            </p>
          </div>
        </div>
      ) : null}

      {/* Interactive Line Chart */}
      <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-6 sm:p-8 mb-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-6">
          <div>
            <h2 className="text-2xl font-semibold text-white">
              {selectedMfr?.name} {selectedModel?.name} · {selectedCountry?.name}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              {displayMode === 'local'
                ? `Nominal historical price in ${selectedCountry?.currencyCode}`
                : 'Converted using strictly era-matched annual FX rates to USD (points without historical FX omitted)'}
            </p>
          </div>
          <span className="text-xs text-slate-400">
            DEMONSTRATION DATA & Firestore Ledger
          </span>
        </div>

        {enrichedSeries.length === 0 ? (
          <div className="h-[260px] flex items-center justify-center text-sm text-slate-400">
            No plottable historical price records found for this selection.
          </div>
        ) : (
          <div className="h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={enrichedSeries} margin={{ top: 10, right: 24, left: 10, bottom: 5 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
                <XAxis
                  dataKey="yearLabel"
                  stroke="#94A3B8"
                  tick={{ fill: '#94A3B8', fontSize: 12 }}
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
                  contentStyle={{
                    backgroundColor: '#0E1420',
                    border: '1px solid rgba(255,255,255,0.14)',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#F8FAFC',
                  }}
                  formatter={(value: unknown) => {
                    const num = typeof value === 'number' ? value : Number(value);
                    if (Number.isNaN(num)) return ['Unavailable', 'Price'];
                    return [
                      formatCurrency(
                        num,
                        displayMode === 'local'
                          ? selectedCountry?.currencyCode || 'USD'
                          : 'USD'
                      ),
                      displayMode === 'local' ? 'Local Price' : 'Era-Matched USD',
                    ];
                  }}
                />
                <Line
                  type="monotone"
                  dataKey={displayMode === 'local' ? 'priceAmount' : 'usdAmount'}
                  stroke="#D4AF37"
                  strokeWidth={2.5}
                  dot={{ r: 5, fill: '#D4AF37', stroke: '#080C14', strokeWidth: 2 }}
                  activeDot={{ r: 7, fill: '#E5C567' }}
                  connectNulls={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Historical Ledger Table */}
      <div className="bg-[#121A29] border border-white/[0.08] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <h3 className="text-base font-semibold text-white">
            Chronological Price Ledger
          </h3>
          <span className="text-xs font-mono tabular-nums text-slate-400">
            {records.length} {records.length === 1 ? 'Entry' : 'Entries'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-white/[0.08] text-xs text-slate-400 bg-[#0E1420]/70">
                <th className="py-3.5 px-6 font-medium">Year</th>
                <th className="py-3.5 px-6 font-medium">Date</th>
                <th className="py-3.5 px-6 font-medium text-right">Local Price</th>
                <th className="py-3.5 px-6 font-medium text-right">Period Change</th>
                <th className="py-3.5 px-6 font-medium text-right">Era USD</th>
                <th className="py-3.5 px-6 font-medium">Basis & Quality</th>
                <th className="py-3.5 px-6 font-medium">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs sm:text-sm">
              {records.map((rec) => {
                const enriched = enrichedSeries.find((e) => e.id === rec.id);
                const src = dataset.dataSources.find((s) => s.id === rec.sourceId);

                return (
                  <tr key={rec.id} className="hover:bg-white/[0.02]">
                    <td className="py-3.5 px-6 font-mono tabular-nums font-semibold text-white">
                      {rec.year}
                    </td>
                    <td className="py-3.5 px-6 font-mono tabular-nums text-slate-400">
                      {rec.recordDate}
                    </td>
                    <td className="py-3.5 px-6 font-mono tabular-nums text-right text-white">
                      {rec.dataQuality === 'unavailable'
                        ? 'Unavailable'
                        : formatCurrency(rec.priceAmount, rec.currencyCode)}
                    </td>
                    <td className="py-3.5 px-6 font-mono tabular-nums text-right text-slate-300">
                      {enriched?.periodPct !== null && enriched?.periodPct !== undefined
                        ? formatSignedPct(enriched.periodPct)
                        : '—'}
                    </td>
                    <td className="py-3.5 px-6 font-mono tabular-nums text-right text-[#E5C567]">
                      {rec.dataQuality === 'unavailable'
                        ? '—'
                        : enriched?.usdUnavailable
                        ? 'FX Unavailable'
                        : enriched?.usdAmount
                        ? formatCurrency(enriched.usdAmount, 'USD')
                        : '—'}
                    </td>
                    <td className="py-3.5 px-6 text-xs text-slate-300">
                      {PRICE_TYPE_LABELS[rec.priceType]} · {DATA_QUALITY_LABELS[rec.dataQuality]} ·{' '}
                      {rec.isDemoData ? 'DEMO' : 'LIVE'}
                    </td>
                    <td className="py-3.5 px-6 text-xs">
                      {src ? (
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#E5C567] hover:underline"
                        >
                          <span>{src.publisher}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        '—'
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
