import {
  ExchangeRate,
  InflationIndex,
  PriceType,
  PRICE_TYPE_LABELS,
} from '../types/autochronicle';

export interface HistoricalConversionResult {
  amount: number | null;
  rateUsed: number | null;
  fromCurrency: string;
  toCurrency: string;
  year: number;
  isUnavailable: boolean;
  reason?: string;
  dataQuality?: 'actual_recorded' | 'estimate';
  sourceId?: string;
}

export interface InflationAdjustmentResult {
  nominalAmount: number;
  realAmount: number | null;
  originalYear: number;
  targetYear: number;
  originalCpi: number | null;
  targetCpi: number | null;
  multiplier: number | null;
  nominalRealDiff: number | null;
  pctDifference: number | null;
  isUnavailable: boolean;
  reason?: string;
}

export interface PriceTypeWarning {
  hasMismatch: boolean;
  severity: 'none' | 'warning';
  title?: string;
  message?: string;
}

/**
 * Era-strict historical currency conversion.
 * NEVER falls back to today's spot FX rate when historical rate is missing.
 */
export function convertHistoricalCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  year: number,
  exchangeRates: ExchangeRate[]
): HistoricalConversionResult {
  if (fromCurrency === toCurrency) {
    return {
      amount,
      rateUsed: 1,
      fromCurrency,
      toCurrency,
      year,
      isUnavailable: false,
      dataQuality: 'actual_recorded',
    };
  }

  const fromRate = exchangeRates.find(
    (r) => r.year === year && r.currencyCode === fromCurrency
  );
  const toRate = exchangeRates.find(
    (r) => r.year === year && r.currencyCode === toCurrency
  );

  if (!fromRate || !toRate || fromRate.unitsPerUsd <= 0 || toRate.unitsPerUsd <= 0) {
    const missing = !fromRate
      ? `${fromCurrency} (${year})`
      : `${toCurrency} (${year})`;
    return {
      amount: null,
      rateUsed: null,
      fromCurrency,
      toCurrency,
      year,
      isUnavailable: true,
      reason: `Historical FX rate unavailable for ${missing}. AUTOCHRONICLE does not substitute current spot rates for historical years.`,
    };
  }

  const amountInUsd = amount / fromRate.unitsPerUsd;
  const converted = amountInUsd * toRate.unitsPerUsd;
  const crossRate = toRate.unitsPerUsd / fromRate.unitsPerUsd;

  return {
    amount: converted,
    rateUsed: crossRate,
    fromCurrency,
    toCurrency,
    year,
    isUnavailable: false,
    dataQuality:
      fromRate.dataQuality === 'estimate' || toRate.dataQuality === 'estimate'
        ? 'estimate'
        : 'actual_recorded',
    sourceId: fromRate.sourceId || toRate.sourceId,
  };
}

/**
 * CPI inflation adjustment for a specific country between originalYear and targetYear.
 */
export function calculateInflationAdjustedPrice(
  nominalAmount: number,
  countryId: string,
  originalYear: number,
  targetYear: number,
  inflationIndices: InflationIndex[]
): InflationAdjustmentResult {
  const origIdx = inflationIndices.find(
    (i) => i.countryId === countryId && i.year === originalYear
  );
  const targetIdx = inflationIndices.find(
    (i) => i.countryId === countryId && i.year === targetYear
  );

  if (!origIdx || !targetIdx || origIdx.cpiValue <= 0) {
    return {
      nominalAmount,
      realAmount: null,
      originalYear,
      targetYear,
      originalCpi: origIdx?.cpiValue ?? null,
      targetCpi: targetIdx?.cpiValue ?? null,
      multiplier: null,
      nominalRealDiff: null,
      pctDifference: null,
      isUnavailable: true,
      reason: `CPI index unavailable for ${countryId} in ${!origIdx ? originalYear : targetYear}.`,
    };
  }

  const multiplier = targetIdx.cpiValue / origIdx.cpiValue;
  const realAmount = nominalAmount * multiplier;
  const nominalRealDiff = realAmount - nominalAmount;
  const pctDifference = ((realAmount - nominalAmount) / nominalAmount) * 100;

  return {
    nominalAmount,
    realAmount,
    originalYear,
    targetYear,
    originalCpi: origIdx.cpiValue,
    targetCpi: targetIdx.cpiValue,
    multiplier,
    nominalRealDiff,
    pctDifference,
    isUnavailable: false,
  };
}

/**
 * Detects ex-showroom / base MSRP vs on-road price basis mismatches.
 */
export function checkPriceTypeCompatibility(
  typeA: PriceType,
  typeB: PriceType
): PriceTypeWarning {
  if (typeA === typeB) {
    return { hasMismatch: false, severity: 'none' };
  }

  const involvesOnRoad = typeA === 'on_road' || typeB === 'on_road';
  if (involvesOnRoad) {
    return {
      hasMismatch: true,
      severity: 'warning',
      title: 'Price Basis Mismatch: Ex-Showroom / MSRP vs. On-Road',
      message: `Comparing ${PRICE_TYPE_LABELS[typeA]} against ${PRICE_TYPE_LABELS[typeB]}. On-road figures include registration fees, road taxes, or quota duties (such as UK OTR or Singapore COE) that are excluded from Ex-Showroom and Base MSRP quotes.`,
    };
  }

  return {
    hasMismatch: true,
    severity: 'warning',
    title: 'Tax Basis Difference: Base MSRP vs. Ex-Showroom',
    message: `Comparing ${PRICE_TYPE_LABELS[typeA]} against ${PRICE_TYPE_LABELS[typeB]}. Ex-showroom prices typically include national VAT/GST, whereas Base MSRP excludes sales tax and destination fees.`,
  };
}

export function formatCurrency(amount: number, currencyCode: string): string {
  const zeroDecimal = ['JPY', 'KRW', 'INR'].includes(currencyCode);
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currencyCode,
      maximumFractionDigits: zeroDecimal ? 0 : 0,
    }).format(amount);
  } catch {
    return `${currencyCode} ${Math.round(amount).toLocaleString('en-US')}`;
  }
}

export function formatSignedPct(value: number): string {
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(1)}%`;
}

export function slugifyId(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
}
