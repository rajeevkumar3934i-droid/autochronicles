import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AutochronicleDataset,
  CarModel,
  CarVariant,
  Country,
  DataSource,
  ExchangeRate,
  InflationIndex,
  Manufacturer,
  PriceRecord,
} from '../types/autochronicle';
import { DEMO_DATASET } from '../data/demoData';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';

async function fetchPublicCollection<T extends { id: string }>(
  collectionName: string,
  maxDocs = 200
): Promise<T[]> {
  try {
    const q = query(
      collection(db, collectionName),
      where('visibility', '==', 'public'),
      limit(maxDocs)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Omit<T, 'id'>), id: d.id } as T));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

function mergeById<T extends { id: string }>(demoItems: T[], liveItems: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of demoItems) {
    map.set(item.id, item);
  }
  for (const item of liveItems) {
    map.set(item.id, item);
  }
  return Array.from(map.values());
}

export interface LoadDatasetResult {
  dataset: AutochronicleDataset;
  liveCounts: {
    countries: number;
    manufacturers: number;
    carModels: number;
    carVariants: number;
    priceRecords: number;
    exchangeRates: number;
    inflationIndices: number;
    dataSources: number;
    totalLive: number;
  };
}

export async function loadMergedDataset(): Promise<LoadDatasetResult> {
  const [
    liveCountries,
    liveManufacturers,
    liveModels,
    liveVariants,
    livePrices,
    liveRates,
    liveInflation,
    liveSources,
  ] = await Promise.all([
    fetchPublicCollection<Country>('countries', 100),
    fetchPublicCollection<Manufacturer>('manufacturers', 100),
    fetchPublicCollection<CarModel>('car_models', 150),
    fetchPublicCollection<CarVariant>('car_variants', 200),
    fetchPublicCollection<PriceRecord>('price_records', 200),
    fetchPublicCollection<ExchangeRate>('exchange_rates', 200),
    fetchPublicCollection<InflationIndex>('inflation_indices', 200),
    fetchPublicCollection<DataSource>('data_sources', 100),
  ]);

  const dataset: AutochronicleDataset = {
    countries: mergeById(DEMO_DATASET.countries, liveCountries),
    manufacturers: mergeById(DEMO_DATASET.manufacturers, liveManufacturers),
    carModels: mergeById(DEMO_DATASET.carModels, liveModels),
    carVariants: mergeById(DEMO_DATASET.carVariants, liveVariants),
    priceRecords: mergeById(DEMO_DATASET.priceRecords, livePrices),
    exchangeRates: mergeById(DEMO_DATASET.exchangeRates, liveRates),
    inflationIndices: mergeById(DEMO_DATASET.inflationIndices, liveInflation),
    dataSources: mergeById(DEMO_DATASET.dataSources, liveSources),
  };

  const totalLive =
    liveCountries.length +
    liveManufacturers.length +
    liveModels.length +
    liveVariants.length +
    livePrices.length +
    liveRates.length +
    liveInflation.length +
    liveSources.length;

  return {
    dataset,
    liveCounts: {
      countries: liveCountries.length,
      manufacturers: liveManufacturers.length,
      carModels: liveModels.length,
      carVariants: liveVariants.length,
      priceRecords: livePrices.length,
      exchangeRates: liveRates.length,
      inflationIndices: liveInflation.length,
      dataSources: liveSources.length,
      totalLive,
    },
  };
}

export async function syncUserProfile(): Promise<{ role: 'viewer' | 'admin' }> {
  const user = auth.currentUser;
  if (!user) return { role: 'viewer' };

  const isBootstrappedAdmin =
    Boolean(user.emailVerified) &&
    user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

  const userRef = doc(db, 'users', user.uid);
  try {
    const existing = await getDoc(userRef);
    if (!existing.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        email: (user.email ?? '').slice(0, 200),
        displayName: (user.displayName ?? 'AUTOCHRONICLE Member').slice(0, 120),
        role: isBootstrappedAdmin ? 'admin' : 'viewer',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { role: isBootstrappedAdmin ? 'admin' : 'viewer' };
    }
    const existingRole = existing.data()?.role === 'admin' ? 'admin' : 'viewer';
    return { role: isBootstrappedAdmin ? 'admin' : existingRole };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function checkIsUserAdmin(): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;
  if (user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  try {
    const userDoc = await getDoc(doc(db, 'users', user.uid));
    return userDoc.exists() && userDoc.data()?.role === 'admin';
  } catch {
    return false;
  }
}

// ================= ADMIN WRITE OPERATIONS =================

export async function createCountry(country: Omit<Country, 'visibility'>): Promise<void> {
  const path = `countries/${country.id}`;
  try {
    await setDoc(doc(db, 'countries', country.id), {
      code: country.code.toUpperCase().slice(0, 3),
      name: country.name.trim().slice(0, 80),
      currencyCode: country.currencyCode.toUpperCase().slice(0, 3),
      currencySymbol: country.currencySymbol.trim().slice(0, 6),
      region: country.region.trim().slice(0, 60),
      defaultPriceType: country.defaultPriceType,
      taxNote: country.taxNote.trim().slice(0, 300),
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createManufacturer(
  item: Omit<Manufacturer, 'visibility'>
): Promise<void> {
  const path = `manufacturers/${item.id}`;
  try {
    await setDoc(doc(db, 'manufacturers', item.id), {
      name: item.name.trim().slice(0, 80),
      countryOfOrigin: item.countryOfOrigin.trim().slice(0, 80),
      foundedYear: Math.round(item.foundedYear),
      segment: item.segment,
      description: item.description.trim().slice(0, 400),
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

async function ensureParentDocInBatch(
  batch: ReturnType<typeof writeBatch>,
  collectionName: string,
  docId: string,
  payload: Record<string, unknown> | null
): Promise<void> {
  if (!payload) return;
  const ref = doc(db, collectionName, docId);
  const existing = await getDoc(ref);
  if (!existing.exists()) {
    batch.set(ref, {
      ...payload,
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
}

export async function createCarModel(item: Omit<CarModel, 'visibility'>): Promise<void> {
  const path = `car_models/${item.id}`;
  try {
    const batch = writeBatch(db);
    const demoMfr = DEMO_DATASET.manufacturers.find((m) => m.id === item.manufacturerId);
    if (demoMfr) {
      const { id: _mfrId, ...mfrFields } = demoMfr;
      await ensureParentDocInBatch(batch, 'manufacturers', demoMfr.id, mfrFields);
    }

    batch.set(doc(db, 'car_models', item.id), {
      manufacturerId: item.manufacturerId,
      name: item.name.trim().slice(0, 100),
      bodyStyle: item.bodyStyle,
      launchYear: Math.round(item.launchYear),
      imageKey: item.imageKey,
      summary: item.summary.trim().slice(0, 360),
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createCarVariant(
  item: Omit<CarVariant, 'visibility'>
): Promise<void> {
  const path = `car_variants/${item.id}`;
  try {
    const batch = writeBatch(db);
    const demoMfr = DEMO_DATASET.manufacturers.find((m) => m.id === item.manufacturerId);
    if (demoMfr) {
      const { id: _mfrId, ...mfrFields } = demoMfr;
      await ensureParentDocInBatch(batch, 'manufacturers', demoMfr.id, mfrFields);
    }
    const demoModel = DEMO_DATASET.carModels.find((m) => m.id === item.modelId);
    if (demoModel) {
      const { id: _modelId, ...modelFields } = demoModel;
      await ensureParentDocInBatch(batch, 'car_models', demoModel.id, modelFields);
    }

    batch.set(doc(db, 'car_variants', item.id), {
      manufacturerId: item.manufacturerId,
      modelId: item.modelId,
      name: item.name.trim().slice(0, 100),
      fuelType: item.fuelType,
      transmission: item.transmission.trim().slice(0, 60),
      engineSpec: item.engineSpec.trim().slice(0, 100),
      modelYearStart: Math.round(item.modelYearStart),
      modelYearEnd: Math.round(item.modelYearEnd),
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createDataSource(
  item: Omit<DataSource, 'visibility'>
): Promise<void> {
  const path = `data_sources/${item.id}`;
  try {
    await setDoc(doc(db, 'data_sources', item.id), {
      name: item.name.trim().slice(0, 140),
      url: item.url.trim().slice(0, 400),
      publisher: item.publisher.trim().slice(0, 120),
      category: item.category,
      reliabilityNote: item.reliabilityNote.trim().slice(0, 300),
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createPriceRecord(
  item: Omit<PriceRecord, 'visibility' | 'createdBy'>
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required.');
  const path = `price_records/${item.id}`;
  try {
    const batch = writeBatch(db);

    const demoMfr = DEMO_DATASET.manufacturers.find((m) => m.id === item.manufacturerId);
    if (demoMfr) {
      const { id: _id, ...fields } = demoMfr;
      await ensureParentDocInBatch(batch, 'manufacturers', demoMfr.id, fields);
    }
    const demoModel = DEMO_DATASET.carModels.find((m) => m.id === item.modelId);
    if (demoModel) {
      const { id: _id, ...fields } = demoModel;
      await ensureParentDocInBatch(batch, 'car_models', demoModel.id, fields);
    }
    const demoVariant = DEMO_DATASET.carVariants.find((v) => v.id === item.variantId);
    if (demoVariant) {
      const { id: _id, ...fields } = demoVariant;
      await ensureParentDocInBatch(batch, 'car_variants', demoVariant.id, fields);
    }
    const demoCountry = DEMO_DATASET.countries.find((c) => c.id === item.countryId);
    if (demoCountry) {
      const { id: _id, ...fields } = demoCountry;
      await ensureParentDocInBatch(batch, 'countries', demoCountry.id, fields);
    }
    const demoSource = DEMO_DATASET.dataSources.find((s) => s.id === item.sourceId);
    if (demoSource) {
      const { id: _id, ...fields } = demoSource;
      await ensureParentDocInBatch(batch, 'data_sources', demoSource.id, fields);
    }

    batch.set(doc(db, 'price_records', item.id), {
      manufacturerId: item.manufacturerId,
      modelId: item.modelId,
      variantId: item.variantId,
      countryId: item.countryId,
      year: Math.round(item.year),
      recordDate: item.recordDate.trim().slice(0, 20),
      priceAmount: Number(item.priceAmount),
      currencyCode: item.currencyCode.toUpperCase().slice(0, 3),
      priceType: item.priceType,
      dataQuality: item.dataQuality,
      verified: Boolean(item.verified),
      sourceId: item.sourceId,
      notes: item.notes.trim().slice(0, 400),
      isDemoData: Boolean(item.isDemoData),
      createdBy: uid,
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePriceRecord(
  recordId: string,
  updates: Partial<
    Pick<
      PriceRecord,
      | 'priceAmount'
      | 'year'
      | 'recordDate'
      | 'currencyCode'
      | 'priceType'
      | 'dataQuality'
      | 'verified'
      | 'sourceId'
      | 'notes'
      | 'isDemoData'
    >
  >
): Promise<void> {
  const path = `price_records/${recordId}`;
  try {
    const ref = doc(db, 'price_records', recordId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      // If editing a demo record not yet persisted to Firestore, persist it cleanly first
      const demo = DEMO_DATASET.priceRecords.find((p) => p.id === recordId);
      if (!demo) throw new Error('Price record not found.');
      await createPriceRecord({
        ...demo,
        ...updates,
        isDemoData: updates.isDemoData ?? false,
      });
      return;
    }

    await updateDoc(ref, {
      ...updates,
      ...(updates.notes !== undefined ? { notes: updates.notes.trim().slice(0, 400) } : {}),
      ...(updates.currencyCode !== undefined
        ? { currencyCode: updates.currencyCode.toUpperCase().slice(0, 3) }
        : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePriceRecord(recordId: string): Promise<void> {
  const path = `price_records/${recordId}`;
  try {
    await deleteDoc(doc(db, 'price_records', recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Explicit admin-initiated seeding of a concise curated subset into Firestore
 * so the live database contains relational starter entities across collections.
 */
export async function seedStarterCatalogToFirestore(): Promise<number> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in as an administrator to sync starter data.');

  try {
    const batch = writeBatch(db);
    let count = 0;

    for (const s of DEMO_DATASET.dataSources.slice(0, 2)) {
      const { id, ...fields } = s;
      await ensureParentDocInBatch(batch, 'data_sources', id, fields);
      count++;
    }

    for (const c of DEMO_DATASET.countries.slice(0, 4)) {
      const { id, ...fields } = c;
      await ensureParentDocInBatch(batch, 'countries', id, fields);
      count++;
    }

    for (const m of DEMO_DATASET.manufacturers.slice(0, 3)) {
      const { id, ...fields } = m;
      await ensureParentDocInBatch(batch, 'manufacturers', id, fields);
      count++;
    }

    const { id: m0Id, ...m0Fields } = DEMO_DATASET.carModels[0];
    await ensureParentDocInBatch(batch, 'car_models', m0Id, m0Fields);
    count++;

    const { id: v0Id, ...v0Fields } = DEMO_DATASET.carVariants[0];
    await ensureParentDocInBatch(batch, 'car_variants', v0Id, v0Fields);
    count++;

    await batch.commit();
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_starter_seed');
  }
}
