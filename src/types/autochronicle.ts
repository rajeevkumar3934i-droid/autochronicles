export type PriceType = 'ex_showroom' | 'on_road' | 'msrp_base';

export type DataQuality = 'actual_recorded' | 'estimate' | 'unavailable';

export type ManufacturerSegment = 'Mass Market' | 'Premium' | 'Luxury' | 'Electric';

export type CarBodyStyle = 'Sedan' | 'SUV' | 'Hatchback' | 'Coupe' | 'Pickup' | 'Electric Fastback';

export type FuelType = 'Petrol' | 'Diesel' | 'Hybrid' | 'Electric' | 'CNG';

export type ImageKey = 'executive' | 'electric' | 'suv' | 'heritage' | 'hero';

export type SourceCategory =
  | 'OEM Official'
  | 'Government Archive'
  | 'Central Bank FX'
  | 'Statistical Bureau CPI'
  | 'Automotive Press';

export type PageId =
  | 'home'
  | 'compare'
  | 'history'
  | 'countries'
  | 'inflation'
  | 'catalogue'
  | 'admin';

export interface UserProfile {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  role: 'viewer' | 'admin';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Country {
  id: string;
  code: string;
  name: string;
  currencyCode: string;
  currencySymbol: string;
  region: string;
  defaultPriceType: PriceType;
  taxNote: string;
  visibility: 'public';
}

export interface Manufacturer {
  id: string;
  name: string;
  countryOfOrigin: string;
  foundedYear: number;
  segment: ManufacturerSegment;
  description: string;
  visibility: 'public';
}

export interface CarModel {
  id: string;
  manufacturerId: string;
  name: string;
  bodyStyle: CarBodyStyle;
  launchYear: number;
  imageKey: ImageKey;
  summary: string;
  visibility: 'public';
}

export interface CarVariant {
  id: string;
  manufacturerId: string;
  modelId: string;
  name: string;
  fuelType: FuelType;
  transmission: string;
  engineSpec: string;
  modelYearStart: number;
  modelYearEnd: number;
  visibility: 'public';
}

export interface PriceRecord {
  id: string;
  manufacturerId: string;
  modelId: string;
  variantId: string;
  countryId: string;
  year: number;
  recordDate: string; // YYYY-MM-DD
  priceAmount: number;
  currencyCode: string;
  priceType: PriceType;
  dataQuality: DataQuality;
  verified: boolean;
  sourceId: string;
  notes: string;
  isDemoData: boolean;
  createdBy: string;
  visibility: 'public';
}

export interface ExchangeRate {
  id: string;
  year: number;
  currencyCode: string;
  unitsPerUsd: number;
  sourceId: string;
  dataQuality: 'actual_recorded' | 'estimate';
  isDemoData: boolean;
  visibility: 'public';
}

export interface InflationIndex {
  id: string;
  countryId: string;
  year: number;
  cpiValue: number;
  baseYear: number;
  sourceId: string;
  dataQuality: 'actual_recorded' | 'estimate';
  isDemoData: boolean;
  visibility: 'public';
}

export interface DataSource {
  id: string;
  name: string;
  url: string;
  publisher: string;
  category: SourceCategory;
  reliabilityNote: string;
  visibility: 'public';
}

export interface AutochronicleDataset {
  countries: Country[];
  manufacturers: Manufacturer[];
  carModels: CarModel[];
  carVariants: CarVariant[];
  priceRecords: PriceRecord[];
  exchangeRates: ExchangeRate[];
  inflationIndices: InflationIndex[];
  dataSources: DataSource[];
}

export const CAR_IMAGE_MAP: Record<ImageKey, string> = {
  hero: '/src/assets/images/hero_autochronicle_gt_1796813550504.jpg',
  executive: '/src/assets/images/car_sedan_executive_1796813550126.jpg',
  electric: '/src/assets/images/car_electric_fastback_1796813548921.jpg',
  suv: '/src/assets/images/car_compact_suv_1796813550588.jpg',
  heritage: '/src/assets/images/car_heritage_sedan_1796813551670.jpg',
};

export const PRICE_TYPE_LABELS: Record<PriceType, string> = {
  ex_showroom: 'Ex-Showroom',
  on_road: 'On-Road (Inc. Taxes & Reg.)',
  msrp_base: 'Base MSRP (Excl. Tax)',
};

export const DATA_QUALITY_LABELS: Record<DataQuality, string> = {
  actual_recorded: 'Actual Recorded',
  estimate: 'Estimated Reference',
  unavailable: 'Data Unavailable',
};

// Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const VALIDATION_PATTERNS = {
  id: /^[a-zA-Z0-9_-]{1,128}$/,
  countryCode: /^[A-Z]{2,3}$/,
  currencyCode: /^[A-Z]{3}$/,
  recordDate: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  url: /^https?:\/\/.+$/,
};
