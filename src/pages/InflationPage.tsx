import React, { useEffect, useMemo, useState } from 'react';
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
  calculateInflationAdjustedPrice,
  formatCurrency,
  formatSignedPct,
} from '../lib/analytics';
import { HomeNavigationSelection } from './HomePage';

interface InflationPageProps {
  initialSelection?: HomeNavigationSelection;
}

export const InflationPage: React.FC<InflationPageProps> = ({ initialSelection }) => {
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
  const [originalYear, setOriginalYear] = useState<number>(1995);
  const [adjustmentYear, setAdjustmentYear] = useState<number>(2025);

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

  const validRecordsForModel = useMemo(
    () =>
      dataset.priceRecords
        .filter(
          (p) =>
            p.modelId === modelId &&
            p.variantId === variantId &&
            p.dataQuality !== 'unavailable' &&
            p.priceAmount > 0
        )
        .sort((a, b) => a.year - b.year),
    [dataset.priceRecords, modelId, variantId]
  );

  const availableCountries = useMemo(() => {
    const ids = new Set(validRecordsForModel.map((r) => r.countryId));
    const list = dataset.countries.filter((c) => ids.has(c.id));
    return list.length > 0 ? list : dataset.countries;
  }, [dataset.countries, validRecordsForModel]);

  useEffect(() => {
    if (
      availableCountries.length > 0 &&
      !availableCountries.some((c) => c.id === countryId)
    ) {
      setCountryId(availableCountries[0].id);
    }
  }, [availableCountries, countryId]);

  const recordsForCountry = useMemo(
    () => validRecordsForModel.filter((r) => r.countryId === countryId),
    [validRecordsForModel, countryId]
  );

  useEffect(() => {
    if (
      recordsForCountry.length > 0 &&
      !recordsForCountry.some((r) => r.year === originalYear)
    ) {
      setOriginalYear(recordsForCountry[0].year);
    }
  }, [recordsForCountry, originalYear]);

  const availableCpiYears = useMemo(() => {
    const years = dataset.inflationIndices
      .filter((i) => i.countryId === countryId)
      .map((i) => i.year)
      .sort((a, b) => b - a);
    return years.length > 0 ? years : [2025, 2024, 2020];
  }, [dataset.inflationIndices, countryId]);

  useEffect(() => {
    if (availableCpiYears.length > 0 && !availableCpiYears.includes(adjustmentYear)) {
      setAdjustmentYear(availableCpiYears[0]);
    }
  }, [availableCpiYears, adjustmentYear]);

  const selectedRecord = useMemo(
    () => recordsForCountry.find((r) => r.year === originalYear) ?? null,
    [recordsForCountry, originalYear]
  );

  const targetActualRecord = useMemo(
    () => recordsForCountry.find((r) => r.year === adjustmentYear) ?? null,
    [recordsForCountry, adjustmentYear]
  );

  const selectedCountry = dataset.countries.find((c) => c.id === countryId);
  const selectedMfr = dataset.manufacturers.find((m) => m.id === manufacturerId);
  const selectedModel = dataset.carModels.find((m) => m.id === modelId);

  const inflationResult = useMemo(() => {
    if (!selectedRecord) return null;
    return calculateInflationAdjustedPrice(
      selectedRecord.priceAmount,
      countryId,
      originalYear,
      adjustmentYear,
      dataset.inflationIndices
    );
  }, [selectedRecord, countryId, originalYear, adjustmentYear, dataset.inflationIndices]);

  // Chart data plotting nominal price vs constant-currency real price (in adjustmentYear purchasing power)
  const chartData = useMemo(() => {
    return recordsForCountry.map((rec) => {
      const calc = calculateInflationAdjustedPrice(
        rec.priceAmount,
        countryId,
        rec.year,
        adjustmentYear,
        dataset.inflationIndices
      );
      return {
        year: String(rec.year),
        nominalPrice: Math.round(rec.priceAmount),
        realPrice: calc.realAmount !== null ? Math.round(calc.realAmount) : null,
      };
    });
  }, [recordsForCountry, countryId, adjustmentYear, dataset.inflationIndices]);

  const realAffordabilityDelta = useMemo(() => {
    if (
      !targetActualRecord ||
      !inflationResult ||
      inflationResult.isUnavailable ||
      inflationResult.realAmount === null
    ) {
      return null;
    }
    const diff = targetActualRecord.priceAmount - inflationResult.realAmount;
    const pct = (diff / inflationResult.realAmount) * 100;
    return { diff, pct };
  }, [targetActualRecord, inflationResult]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-8">
        <p className="text-xs text-[#E5C567] font-medium mb-1.5">
          Purchasing Power & CPI Deflation Engine
        </p>
        <h1 className="text-4xl font-semibold text-white mb-2">
          Inflation Analysis
        </h1>
        <p className="text-sm text-slate-400 max-w-2xl">
          Measure the gap between nominal sticker prices and real inflation-adjusted purchasing
          power using country-specific Consumer Price Index (CPI) series.
        </p>
      </div>

      {/* Controls */}
      <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-6 mb-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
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
            <span className="block text-xs text-slate-400 mb-1.5">Country</span>
            <select
              value={countryId}
              onChange={(e) => setCountryId(e.target.value)}
              className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2.5 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
            >
              {availableCountries.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.currencyCode})
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-xs text-slate-400 mb-1.5">Original Year</span>
            <select
              value={originalYear}
              onChange={(e) => setOriginalYear(Number(e.target.value))}
              className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2.5 text-sm font-mono tabular-nums text-white focus:border-[#D4AF37] focus:outline-none"
            >
              {recordsForCountry.map((r) => (
                <option key={r.id} value={r.year}>
                  {r.year}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-xs text-slate-400 mb-1.5">Adjustment Year</span>
            <select
              value={adjustmentYear}
              onChange={(e) => setAdjustmentYear(Number(e.target.value))}
              className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2.5 text-sm font-mono tabular-nums text-white focus:border-[#D4AF37] focus:outline-none"
            >
              {availableCpiYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* 4 Core Inflation Metrics */}
      {selectedRecord && inflationResult ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-6">
            <p className="text-xs text-slate-400 mb-1.5">
              Original Historical Price ({originalYear})
            </p>
            <p className="text-2xl font-mono tabular-nums font-semibold text-white">
              {formatCurrency(selectedRecord.priceAmount, selectedRecord.currencyCode)}
            </p>
            <p className="text-xs text-slate-400 mt-1.5">
              Nominal {selectedRecord.currencyCode} · CPI {inflationResult.originalCpi ?? '—'}
            </p>
          </div>

          <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-6">
            <p className="text-xs text-slate-400 mb-1.5">
              Inflation-Adjusted Price ({adjustmentYear})
            </p>
            <p className="text-2xl font-mono tabular-nums font-semibold text-[#E5C567]">
              {!inflationResult.isUnavailable && inflationResult.realAmount !== null
                ? formatCurrency(inflationResult.realAmount, selectedRecord.currencyCode)
                : 'CPI Unavailable'}
            </p>
            <p className="text-xs text-slate-400 mt-1.5">
              Equivalent {adjustmentYear} purchasing power
            </p>
          </div>

          <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-6">
            <p className="text-xs text-slate-400 mb-1.5">Inflation-Adjustment Year</p>
            <p className="text-2xl font-mono tabular-nums font-semibold text-white">
              {adjustmentYear}
            </p>
            <p className="text-xs font-mono tabular-nums text-slate-400 mt-1.5">
              CPI Index {inflationResult.targetCpi ?? '—'} ·{' '}
              {inflationResult.multiplier ? `${inflationResult.multiplier.toFixed(2)}× factor` : '—'}
            </p>
          </div>

          <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-6">
            <p className="text-xs text-slate-400 mb-1.5">
              Nominal vs. Real Difference
            </p>
            <p className="text-2xl font-mono tabular-nums font-semibold text-white">
              {!inflationResult.isUnavailable && inflationResult.nominalRealDiff !== null
                ? `${inflationResult.nominalRealDiff >= 0 ? '+' : ''}${formatCurrency(
                    inflationResult.nominalRealDiff,
                    selectedRecord.currencyCode
                  )}`
                : '—'}
            </p>
            <p className="text-xs font-mono tabular-nums text-[#E5C567] mt-1.5">
              {inflationResult.pctDifference !== null
                ? `${formatSignedPct(inflationResult.pctDifference)} cumulative CPI shift`
                : inflationResult.reason}
            </p>
          </div>
        </div>
      ) : (
        <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-8 mb-8 text-sm text-slate-400">
          No historical price record available for this vehicle in {selectedCountry?.name}.
        </div>
      )}

      {/* Real-Terms Affordability Comparison Callout */}
      {realAffordabilityDelta && targetActualRecord && inflationResult?.realAmount && (
        <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-6 mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#E5C567] font-medium mb-1">
              Real-Terms Affordability Verdict ({originalYear} vs. {adjustmentYear})
            </p>
            <p className="text-sm text-slate-200 leading-relaxed max-w-3xl">
              The {originalYear} {selectedMfr?.name} {selectedModel?.name} adjusted to{' '}
              <span className="font-mono">{adjustmentYear}</span> currency equals{' '}
              <span className="font-mono text-white font-semibold">
                {formatCurrency(inflationResult.realAmount, targetActualRecord.currencyCode)}
              </span>
              , compared to the actual recorded {adjustmentYear} price of{' '}
              <span className="font-mono text-white font-semibold">
                {formatCurrency(targetActualRecord.priceAmount, targetActualRecord.currencyCode)}
              </span>
              . In real inflation-adjusted terms, the car is{' '}
              <span
                className={`font-mono font-semibold ${
                  realAffordabilityDelta.pct <= 0 ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {Math.abs(realAffordabilityDelta.pct).toFixed(1)}%{' '}
                {realAffordabilityDelta.pct <= 0 ? 'more affordable' : 'more expensive'}
              </span>{' '}
              in {adjustmentYear} than in {originalYear}.
            </p>
          </div>
          <div className="font-mono tabular-nums text-right shrink-0">
            <p className="text-xs text-slate-400">Real Price Variance</p>
            <p
              className={`text-2xl font-semibold ${
                realAffordabilityDelta.pct <= 0 ? 'text-emerald-400' : 'text-amber-300'
              }`}
            >
              {formatSignedPct(realAffordabilityDelta.pct)}
            </p>
          </div>
        </div>
      )}

      {/* Nominal vs Real Line Chart */}
      <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-6 sm:p-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-6">
          <div>
            <h2 className="text-2xl font-semibold text-white">
              Nominal vs. Inflation-Adjusted Trajectory ({adjustmentYear} Constant{' '}
              {selectedCountry?.currencyCode})
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Compares historical sticker prices (silver) against their real value restated in{' '}
              {adjustmentYear} purchasing power (champagne gold). DEMONSTRATION DATA.
            </p>
          </div>
        </div>

        {chartData.length === 0 ? (
          <div className="h-[260px] flex items-center justify-center text-sm text-slate-400">
            Select a vehicle and market with multi-year price history to plot nominal vs. real
            trends.
          </div>
        ) : (
          <div className="h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 24, left: 10, bottom: 5 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
                <XAxis dataKey="year" stroke="#94A3B8" tick={{ fill: '#94A3B8', fontSize: 12 }} />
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
                  formatter={(value: unknown, name: unknown) => [
                    formatCurrency(Number(value), selectedCountry?.currencyCode || 'USD'),
                    String(name),
                  ]}
                />
                <Line
                  type="monotone"
                  dataKey="nominalPrice"
                  name="Nominal Historical Price"
                  stroke="#94A3B8"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={{ r: 4, fill: '#94A3B8' }}
                />
                <Line
                  type="monotone"
                  dataKey="realPrice"
                  name={`Real Price (${adjustmentYear} Constant)`}
                  stroke="#D4AF37"
                  strokeWidth={2.5}
                  dot={{ r: 5, fill: '#D4AF37', stroke: '#080C14', strokeWidth: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
};
