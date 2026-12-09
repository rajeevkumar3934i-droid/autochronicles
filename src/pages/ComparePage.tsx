import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowLeftRight, CheckCircle2, ExternalLink, Info } from 'lucide-react';
import { useData } from '../context/DataContext';
import {
  checkPriceTypeCompatibility,
  convertHistoricalCurrency,
  formatCurrency,
  formatSignedPct,
} from '../lib/analytics';
import {
  DATA_QUALITY_LABELS,
  PRICE_TYPE_LABELS,
} from '../types/autochronicle';
import { HomeNavigationSelection } from './HomePage';

interface ComparePageProps {
  initialSelection?: HomeNavigationSelection;
}

const BASE_CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'JPY', 'AUD', 'CAD', 'SGD'];

const PRESETS = [
  {
    label: 'Corolla · US vs SG (2024)',
    manufacturerId: 'toyota',
    modelId: 'toyota_corolla',
    variantId: 'corolla_base_sedan',
    countryA: 'US',
    countryB: 'SG',
    year: 2024,
  },
  {
    label: 'BMW 3 Series · DE vs IN (2024)',
    manufacturerId: 'bmw',
    modelId: 'bmw_3series',
    variantId: 'bmw_320i_330i',
    countryA: 'DE',
    countryB: 'IN',
    year: 2024,
  },
  {
    label: 'Golf · DE vs US/GB (1995 FX Test)',
    manufacturerId: 'volkswagen',
    modelId: 'vw_golf',
    variantId: 'golf_life_tsi',
    countryA: 'DE',
    countryB: 'GB',
    year: 1995,
  },
  {
    label: 'Corolla · US vs IN (2024 Unavailable)',
    manufacturerId: 'toyota',
    modelId: 'toyota_corolla',
    variantId: 'corolla_base_sedan',
    countryA: 'US',
    countryB: 'IN',
    year: 2024,
  },
];

export const ComparePage: React.FC<ComparePageProps> = ({ initialSelection }) => {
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
  const [countryA, setCountryA] = useState(initialSelection?.countryA || 'US');
  const [countryB, setCountryB] = useState(initialSelection?.countryB || 'SG');
  const [year, setYear] = useState<number>(initialSelection?.year || 2024);
  const [baseCurrency, setBaseCurrency] = useState<string>('USD');

  const modelsForMfr = useMemo(
    () => dataset.carModels.filter((m) => m.manufacturerId === manufacturerId),
    [dataset.carModels, manufacturerId]
  );

  const variantsForModel = useMemo(
    () => dataset.carVariants.filter((v) => v.modelId === modelId),
    [dataset.carVariants, modelId]
  );

  // Keep cascading dropdowns consistent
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
    const yearsSet = new Set<number>();
    dataset.priceRecords
      .filter((p) => p.modelId === modelId && p.variantId === variantId)
      .forEach((p) => yearsSet.add(p.year));
    const arr = Array.from(yearsSet).sort((a, b) => b - a);
    return arr.length > 0 ? arr : [2024, 2020, 2015, 2010];
  }, [dataset.priceRecords, modelId, variantId]);

  useEffect(() => {
    if (availableYears.length > 0 && !availableYears.includes(year)) {
      setYear(availableYears[0]);
    }
  }, [availableYears, year]);

  const recA = useMemo(
    () =>
      dataset.priceRecords.find(
        (p) =>
          p.modelId === modelId &&
          p.variantId === variantId &&
          p.countryId === countryA &&
          p.year === year
      ) ?? null,
    [dataset.priceRecords, modelId, variantId, countryA, year]
  );

  const recB = useMemo(
    () =>
      dataset.priceRecords.find(
        (p) =>
          p.modelId === modelId &&
          p.variantId === variantId &&
          p.countryId === countryB &&
          p.year === year
      ) ?? null,
    [dataset.priceRecords, modelId, variantId, countryB, year]
  );

  const countryObjA = dataset.countries.find((c) => c.id === countryA);
  const countryObjB = dataset.countries.find((c) => c.id === countryB);
  const selectedMfr = dataset.manufacturers.find((m) => m.id === manufacturerId);
  const selectedModel = dataset.carModels.find((m) => m.id === modelId);
  const selectedVariant = dataset.carVariants.find((v) => v.id === variantId);

  const convA = useMemo(() => {
    if (!recA || recA.dataQuality === 'unavailable') return null;
    return convertHistoricalCurrency(
      recA.priceAmount,
      recA.currencyCode,
      baseCurrency,
      year,
      dataset.exchangeRates
    );
  }, [recA, baseCurrency, year, dataset.exchangeRates]);

  const convB = useMemo(() => {
    if (!recB || recB.dataQuality === 'unavailable') return null;
    return convertHistoricalCurrency(
      recB.priceAmount,
      recB.currencyCode,
      baseCurrency,
      year,
      dataset.exchangeRates
    );
  }, [recB, baseCurrency, year, dataset.exchangeRates]);

  const priceTypeWarning = useMemo(() => {
    if (!recA || !recB) return { hasMismatch: false, severity: 'none' as const };
    if (recA.dataQuality === 'unavailable' || recB.dataQuality === 'unavailable') {
      return { hasMismatch: false, severity: 'none' as const };
    }
    return checkPriceTypeCompatibility(recA.priceType, recB.priceType);
  }, [recA, recB]);

  const diffMetrics = useMemo(() => {
    if (
      !convA ||
      !convB ||
      convA.isUnavailable ||
      convB.isUnavailable ||
      convA.amount === null ||
      convB.amount === null ||
      convA.amount === 0
    ) {
      return null;
    }
    const delta = convB.amount - convA.amount;
    const pct = (delta / convA.amount) * 100;
    return { delta, pct };
  }, [convA, convB]);

  const sourceA = recA ? dataset.dataSources.find((s) => s.id === recA.sourceId) : null;
  const sourceB = recB ? dataset.dataSources.find((s) => s.id === recB.sourceId) : null;

  const swapCountries = () => {
    setCountryA(countryB);
    setCountryB(countryA);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-8">
        <p className="text-xs text-[#E5C567] font-medium mb-1.5">
          Bilateral Market & Currency Comparator
        </p>
        <h1 className="text-4xl font-semibold text-white mb-2">
          Car Price Comparison
        </h1>
        <p className="text-sm text-slate-400 max-w-2xl">
          Compare local-currency pricing for a specific automobile across two countries in a chosen
          historical year, converted strictly using that year’s historical exchange rate.
        </p>
      </div>

      {/* Quick Presets */}
      <div className="flex flex-wrap items-center gap-2 mb-6">
        <span className="text-xs text-slate-400 mr-1">Example Scenarios:</span>
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => {
              setManufacturerId(p.manufacturerId);
              setModelId(p.modelId);
              setVariantId(p.variantId);
              setCountryA(p.countryA);
              setCountryB(p.countryB);
              setYear(p.year);
            }}
            className="px-3 py-1.5 text-xs font-medium text-slate-300 bg-[#121A29] border border-white/10 rounded-md hover:border-[#D4AF37]/60 hover:text-[#E5C567] transition-colors cursor-pointer whitespace-nowrap"
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Filter Control Bar */}
      <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-6 mb-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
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
            <span className="block text-xs text-slate-400 mb-1.5">Historical Year</span>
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
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
          <label className="block sm:col-span-4">
            <span className="block text-xs text-slate-400 mb-1.5">First Country</span>
            <select
              value={countryA}
              onChange={(e) => setCountryA(e.target.value)}
              className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2.5 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
            >
              {dataset.countries.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.currencyCode})
                </option>
              ))}
            </select>
          </label>

          <div className="sm:col-span-1 flex justify-center">
            <button
              type="button"
              onClick={swapCountries}
              aria-label="Swap first and second country"
              className="p-2.5 bg-[#0E1420] border border-white/12 rounded-md text-slate-300 hover:text-[#E5C567] hover:border-[#D4AF37]/60 transition-colors cursor-pointer"
            >
              <ArrowLeftRight className="w-4 h-4" />
            </button>
          </div>

          <label className="block sm:col-span-4">
            <span className="block text-xs text-slate-400 mb-1.5">Second Country</span>
            <select
              value={countryB}
              onChange={(e) => setCountryB(e.target.value)}
              className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2.5 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
            >
              {dataset.countries.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.currencyCode})
                </option>
              ))}
            </select>
          </label>

          <label className="block sm:col-span-3">
            <span className="block text-xs text-slate-400 mb-1.5">Base Conversion Currency</span>
            <select
              value={baseCurrency}
              onChange={(e) => setBaseCurrency(e.target.value)}
              className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2.5 text-sm font-mono text-white focus:border-[#D4AF37] focus:outline-none"
            >
              {BASE_CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* PRICE TYPE MISMATCH WARNING */}
      {priceTypeWarning.hasMismatch && (
        <div
          role="alert"
          className="mb-8 bg-amber-950/35 border border-amber-500/40 rounded-lg p-5 flex items-start gap-3.5"
        >
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-amber-200 mb-1">
              {priceTypeWarning.title}
            </p>
            <p className="text-xs text-amber-100/80 leading-relaxed">
              {priceTypeWarning.message}
            </p>
          </div>
        </div>
      )}

      {/* SIDE-BY-SIDE RESULTS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10">
        {[
          {
            slot: 'First Market',
            country: countryObjA,
            rec: recA,
            conv: convA,
            source: sourceA,
          },
          {
            slot: 'Second Market',
            country: countryObjB,
            rec: recB,
            conv: convB,
            source: sourceB,
          },
        ].map(({ slot, country, rec, conv, source }) => (
          <div
            key={slot}
            className="bg-[#121A29] border border-white/[0.08] rounded-lg p-6 flex flex-col"
          >
            <div className="flex items-center justify-between text-xs text-slate-400 mb-3">
              <span>{slot} · {year}</span>
              <span>
                {rec?.isDemoData
                  ? 'DEMONSTRATION DATA'
                  : rec
                  ? 'Firestore Record'
                  : 'No Record'}
              </span>
            </div>

            <h2 className="text-2xl font-semibold text-white mb-1">
              {country?.name ?? 'Unknown Market'}
            </h2>
            <p className="text-xs text-slate-400 mb-6">
              {selectedMfr?.name} {selectedModel?.name} · {selectedVariant?.name}
            </p>

            {!rec ? (
              <div className="py-6 border-t border-white/[0.08]">
                <p className="text-sm font-medium text-slate-300 mb-1">
                  Price Record Unavailable
                </p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  No price entry exists for {country?.name} in {year}. Administrators can add
                  verified historical records in the Admin Console.
                </p>
              </div>
            ) : rec.dataQuality === 'unavailable' ? (
              <div className="py-6 border-t border-white/[0.08]">
                <p className="text-sm font-semibold text-amber-300 mb-1">
                  Data Explicitly Unavailable
                </p>
                <p className="text-xs text-slate-300 leading-relaxed">{rec.notes}</p>
              </div>
            ) : (
              <div className="space-y-5 pt-4 border-t border-white/[0.08] flex-1 flex flex-col">
                <div>
                  <p className="text-xs text-slate-400 mb-1">
                    Original Local Price ({rec.currencyCode})
                  </p>
                  <p className="text-3xl font-mono tabular-nums font-semibold text-white">
                    {formatCurrency(rec.priceAmount, rec.currencyCode)}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {PRICE_TYPE_LABELS[rec.priceType]}
                  </p>
                </div>

                <div className="pt-4 border-t border-white/[0.06]">
                  <p className="text-xs text-slate-400 mb-1">
                    Converted ({year} Historical FX to {baseCurrency})
                  </p>
                  {conv && !conv.isUnavailable && conv.amount !== null ? (
                    <>
                      <p className="text-2xl font-mono tabular-nums font-semibold text-[#E5C567]">
                        {formatCurrency(conv.amount, baseCurrency)}
                      </p>
                      <p className="text-xs font-mono tabular-nums text-slate-400 mt-1">
                        1 {rec.currencyCode} = {conv.rateUsed?.toFixed(4)} {baseCurrency} ({year})
                      </p>
                    </>
                  ) : (
                    <div className="text-xs text-amber-300 leading-relaxed">
                      {conv?.reason || 'Historical FX unavailable for this era.'}
                    </div>
                  )}
                </div>

                <div className="mt-auto pt-4 border-t border-white/[0.06] text-xs text-slate-400 space-y-1">
                  <div className="flex items-center justify-between">
                    <span>Data Quality</span>
                    <span className="text-slate-200">
                      {DATA_QUALITY_LABELS[rec.dataQuality]}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Verification</span>
                    <span
                      className={`inline-flex items-center gap-1 ${
                        rec.verified ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    >
                      {rec.verified && <CheckCircle2 className="w-3.5 h-3.5" />}
                      {rec.verified ? 'Verified' : 'Unverified Estimate'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Record Date</span>
                    <span className="font-mono tabular-nums text-slate-200">
                      {rec.recordDate}
                    </span>
                  </div>
                  {source && (
                    <div className="pt-2">
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#E5C567] hover:underline"
                      >
                        <span className="truncate max-w-[230px]">{source.name}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}

        {/* DIFFERENTIAL SUMMARY PANEL */}
        <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-6 flex flex-col">
          <p className="text-xs text-[#E5C567] font-medium mb-3">
            Cross-Country Spread Analysis
          </p>
          <h2 className="text-2xl font-semibold text-white mb-6">
            Percentage Difference
          </h2>

          {diffMetrics ? (
            <div className="space-y-6 flex-1 flex flex-col">
              <div>
                <p className="text-xs text-slate-400 mb-1">
                  {countryObjB?.name} vs. {countryObjA?.name} ({baseCurrency})
                </p>
                <p
                  className={`text-4xl font-mono tabular-nums font-semibold ${
                    diffMetrics.pct > 0 ? 'text-amber-300' : 'text-emerald-400'
                  }`}
                >
                  {formatSignedPct(diffMetrics.pct)}
                </p>
                <p className="text-sm font-mono tabular-nums text-slate-300 mt-2">
                  {diffMetrics.delta >= 0 ? '+' : ''}
                  {formatCurrency(diffMetrics.delta, baseCurrency)} absolute spread
                </p>
              </div>

              <div className="pt-4 border-t border-white/[0.06] text-xs text-slate-300 leading-relaxed space-y-2">
                <p>
                  In <span className="font-mono">{year}</span>, the{' '}
                  <span className="text-white font-medium">
                    {selectedMfr?.name} {selectedModel?.name}
                  </span>{' '}
                  was{' '}
                  <span className="font-mono font-semibold text-[#E5C567]">
                    {Math.abs(diffMetrics.pct).toFixed(1)}%{' '}
                    {diffMetrics.pct >= 0 ? 'more expensive' : 'less expensive'}
                  </span>{' '}
                  in {countryObjB?.name} than in {countryObjA?.name} using {year} average FX rates.
                </p>
                {priceTypeWarning.hasMismatch && (
                  <p className="text-amber-300">
                    Note: Tax and registration scopes differ between these two markets.
                  </p>
                )}
              </div>

              <div className="mt-auto pt-4 border-t border-white/[0.06] flex items-start gap-2 text-xs text-slate-400">
                <Info className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                <span>
                  Era-strict FX policy active: historical years never fall back to current spot
                  exchange rates.
                </span>
              </div>
            </div>
          ) : (
            <div className="py-6 border-t border-white/[0.08] text-xs text-slate-400 leading-relaxed">
              Percentage spread cannot be calculated because either one country’s price record is
              unavailable for <span className="font-mono text-white">{year}</span> or an
              era-matched historical exchange rate for <span className="font-mono">{year}</span> is
              not available (for example, EUR prior to 1999).
            </div>
          )}
        </div>
      </div>

      {/* DETAILED COMPARISON TABLE */}
      <div className="bg-[#121A29] border border-white/[0.08] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-white">
            Side-by-Side Provenance & Specification Table
          </h3>
          <span className="text-xs text-slate-400">
            All figures aligned in tabular monospace
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-white/[0.08] text-xs text-slate-400 bg-[#0E1420]/70">
                <th className="py-3.5 px-6 font-medium">Attribute</th>
                <th className="py-3.5 px-6 font-medium">{countryObjA?.name ?? countryA}</th>
                <th className="py-3.5 px-6 font-medium">{countryObjB?.name ?? countryB}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs sm:text-sm">
              <tr>
                <td className="py-3.5 px-6 text-slate-400">Original Currency Price</td>
                <td className="py-3.5 px-6 font-mono tabular-nums text-white">
                  {recA && recA.dataQuality !== 'unavailable'
                    ? formatCurrency(recA.priceAmount, recA.currencyCode)
                    : 'Unavailable'}
                </td>
                <td className="py-3.5 px-6 font-mono tabular-nums text-white">
                  {recB && recB.dataQuality !== 'unavailable'
                    ? formatCurrency(recB.priceAmount, recB.currencyCode)
                    : 'Unavailable'}
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-6 text-slate-400">
                  Converted Price ({baseCurrency} · {year} FX)
                </td>
                <td className="py-3.5 px-6 font-mono tabular-nums text-[#E5C567]">
                  {convA && !convA.isUnavailable && convA.amount !== null
                    ? formatCurrency(convA.amount, baseCurrency)
                    : 'FX Unavailable'}
                </td>
                <td className="py-3.5 px-6 font-mono tabular-nums text-[#E5C567]">
                  {convB && !convB.isUnavailable && convB.amount !== null
                    ? formatCurrency(convB.amount, baseCurrency)
                    : 'FX Unavailable'}
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-6 text-slate-400">Price Type & Tax Scope</td>
                <td className="py-3.5 px-6 text-slate-200">
                  {recA ? PRICE_TYPE_LABELS[recA.priceType] : '—'}
                </td>
                <td className="py-3.5 px-6 text-slate-200">
                  {recB ? PRICE_TYPE_LABELS[recB.priceType] : '—'}
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-6 text-slate-400">Market Tax Convention</td>
                <td className="py-3.5 px-6 text-slate-300 text-xs">{countryObjA?.taxNote ?? '—'}</td>
                <td className="py-3.5 px-6 text-slate-300 text-xs">{countryObjB?.taxNote ?? '—'}</td>
              </tr>
              <tr>
                <td className="py-3.5 px-6 text-slate-400">Record Date & Data Classification</td>
                <td className="py-3.5 px-6 text-slate-300 font-mono tabular-nums text-xs">
                  {recA
                    ? `${recA.recordDate} · ${DATA_QUALITY_LABELS[recA.dataQuality]} · ${
                        recA.isDemoData ? 'DEMO' : 'LIVE'
                      }`
                    : '—'}
                </td>
                <td className="py-3.5 px-6 text-slate-300 font-mono tabular-nums text-xs">
                  {recB
                    ? `${recB.recordDate} · ${DATA_QUALITY_LABELS[recB.dataQuality]} · ${
                        recB.isDemoData ? 'DEMO' : 'LIVE'
                      }`
                    : '—'}
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-6 text-slate-400">Source & Attribution</td>
                <td className="py-3.5 px-6 text-xs text-slate-300">
                  {sourceA ? `${sourceA.name} (${sourceA.publisher})` : '—'}
                </td>
                <td className="py-3.5 px-6 text-xs text-slate-300">
                  {sourceB ? `${sourceB.name} (${sourceB.publisher})` : '—'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
