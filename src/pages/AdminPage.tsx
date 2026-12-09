import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import { useData } from '../context/DataContext';
import {
  createCarModel,
  createCarVariant,
  createCountry,
  createDataSource,
  createManufacturer,
  createPriceRecord,
  deletePriceRecord,
  seedStarterCatalogToFirestore,
  updatePriceRecord,
} from '../lib/firestoreService';
import { formatCurrency, slugifyId } from '../lib/analytics';
import {
  CarBodyStyle,
  DataQuality,
  FuelType,
  ImageKey,
  ManufacturerSegment,
  PriceRecord,
  PriceType,
  PRICE_TYPE_LABELS,
  SourceCategory,
  VALIDATION_PATTERNS,
} from '../types/autochronicle';

type AdminTab = 'prices' | 'catalog' | 'markets';

export const AdminPage: React.FC = () => {
  const {
    dataset,
    liveCounts,
    loading,
    refreshData,
    user,
    authReady,
    isAdmin,
    authError,
    signInWithGoogle,
    signOutUser,
  } = useData();

  const [activeTab, setActiveTab] = useState<AdminTab>('prices');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Price record filter + edit state
  const [priceSearch, setPriceSearch] = useState('');
  const [editingRecord, setEditingRecord] = useState<PriceRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Add Price Record form state
  const [prMfrId, setPrMfrId] = useState('toyota');
  const [prModelId, setPrModelId] = useState('toyota_corolla');
  const [prVariantId, setPrVariantId] = useState('corolla_base_sedan');
  const [prCountryId, setPrCountryId] = useState('US');
  const [prYear, setPrYear] = useState('2025');
  const [prDate, setPrDate] = useState('2025-06-01');
  const [prAmount, setPrAmount] = useState('22800');
  const [prPriceType, setPrPriceType] = useState<PriceType>('msrp_base');
  const [prQuality, setPrQuality] = useState<DataQuality>('actual_recorded');
  const [prSourceId, setPrSourceId] = useState('src_oem_global');
  const [prVerified, setPrVerified] = useState(true);
  const [prNotes, setPrNotes] = useState('');

  // Add Manufacturer form state
  const [mfrName, setMfrName] = useState('');
  const [mfrOrigin, setMfrOrigin] = useState('');
  const [mfrFounded, setMfrFounded] = useState('1960');
  const [mfrSegment, setMfrSegment] = useState<ManufacturerSegment>('Premium');
  const [mfrDesc, setMfrDesc] = useState('');

  // Add Car Model form state
  const [modelMfrId, setModelMfrId] = useState('toyota');
  const [modelName, setModelName] = useState('');
  const [modelBodyStyle, setModelBodyStyle] = useState<CarBodyStyle>('Sedan');
  const [modelLaunchYear, setModelLaunchYear] = useState('2020');
  const [modelImageKey, setModelImageKey] = useState<ImageKey>('executive');
  const [modelSummary, setModelSummary] = useState('');

  // Add Car Variant form state
  const [varMfrId, setVarMfrId] = useState('toyota');
  const [varModelId, setVarModelId] = useState('toyota_corolla');
  const [varName, setVarName] = useState('');
  const [varFuel, setVarFuel] = useState<FuelType>('Hybrid');
  const [varTrans, setVarTrans] = useState('Automatic');
  const [varEngine, setVarEngine] = useState('2.0L Hybrid');
  const [varStart, setVarStart] = useState('2020');
  const [varEnd, setVarEnd] = useState('2025');

  // Add Country form state
  const [ctryCode, setCtryCode] = useState('');
  const [ctryName, setCtryName] = useState('');
  const [ctryCurrCode, setCtryCurrCode] = useState('');
  const [ctryCurrSym, setCtryCurrSym] = useState('');
  const [ctryRegion, setCtryRegion] = useState('Europe');
  const [ctryDefaultPriceType, setCtryDefaultPriceType] = useState<PriceType>('ex_showroom');
  const [ctryTaxNote, setCtryTaxNote] = useState('');

  // Add Source URL form state
  const [srcName, setSrcName] = useState('');
  const [srcUrl, setSrcUrl] = useState('https://');
  const [srcPublisher, setSrcPublisher] = useState('');
  const [srcCategory, setSrcCategory] = useState<SourceCategory>('OEM Official');
  const [srcReliability, setSrcReliability] = useState('');

  const modelsForPrMfr = useMemo(
    () => dataset.carModels.filter((m) => m.manufacturerId === prMfrId),
    [dataset.carModels, prMfrId]
  );

  const variantsForPrModel = useMemo(
    () => dataset.carVariants.filter((v) => v.modelId === prModelId),
    [dataset.carVariants, prModelId]
  );

  const modelsForVarMfr = useMemo(
    () => dataset.carModels.filter((m) => m.manufacturerId === varMfrId),
    [dataset.carModels, varMfrId]
  );

  const filteredPrices = useMemo(() => {
    const q = priceSearch.trim().toLowerCase();
    return [...dataset.priceRecords]
      .sort((a, b) => b.year - a.year)
      .filter((p) => {
        if (!q) return true;
        const mfr = dataset.manufacturers.find((m) => m.id === p.manufacturerId)?.name ?? '';
        const model = dataset.carModels.find((m) => m.id === p.modelId)?.name ?? '';
        const country = dataset.countries.find((c) => c.id === p.countryId)?.name ?? '';
        return `${mfr} ${model} ${country} ${p.year} ${p.currencyCode}`
          .toLowerCase()
          .includes(q);
      });
  }, [dataset, priceSearch]);

  const runAction = async (fn: () => Promise<void>, successMessage: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      await fn();
      await refreshData();
      setFeedback({ type: 'success', text: successMessage });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Operation failed.';
      setFeedback({ type: 'error', text: msg });
    } finally {
      setBusy(false);
    }
  };

  const handleAddPrice = async (e: React.FormEvent) => {
    e.preventDefault();
    const country = dataset.countries.find((c) => c.id === prCountryId);
    const yearNum = Number(prYear);
    const amountNum = Number(prAmount);

    if (!country) {
      setFeedback({ type: 'error', text: 'Select a valid country.' });
      return;
    }
    if (!VALIDATION_PATTERNS.recordDate.test(prDate)) {
      setFeedback({ type: 'error', text: 'Record date must use YYYY-MM-DD format.' });
      return;
    }
    if (Number.isNaN(yearNum) || yearNum < 1950 || yearNum > 2035) {
      setFeedback({ type: 'error', text: 'Enter a valid historical year between 1950 and 2035.' });
      return;
    }
    if (prQuality !== 'unavailable' && (Number.isNaN(amountNum) || amountNum <= 0)) {
      setFeedback({ type: 'error', text: 'Enter a positive price amount.' });
      return;
    }

    const id = `pr_${slugifyId(prModelId)}_${country.code.toLowerCase()}_${yearNum}_${Date.now()
      .toString()
      .slice(-4)}`;

    await runAction(
      () =>
        createPriceRecord({
          id,
          manufacturerId: prMfrId,
          modelId: prModelId,
          variantId: prVariantId,
          countryId: prCountryId,
          year: yearNum,
          recordDate: prDate,
          priceAmount: prQuality === 'unavailable' ? 0 : amountNum,
          currencyCode: country.currencyCode,
          priceType: prPriceType,
          dataQuality: prQuality,
          verified: prVerified,
          sourceId: prSourceId,
          notes: prNotes || `Recorded ${yearNum} ${country.name} market entry.`,
          isDemoData: false,
        }),
      `Saved ${yearNum} ${country.name} price record to Firestore.`
    );
    setPrNotes('');
  };

  const handleSaveEditPrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    if (!VALIDATION_PATTERNS.recordDate.test(editingRecord.recordDate)) {
      setFeedback({ type: 'error', text: 'Record date must use YYYY-MM-DD format.' });
      return;
    }
    await runAction(
      () =>
        updatePriceRecord(editingRecord.id, {
          priceAmount: Number(editingRecord.priceAmount),
          year: Number(editingRecord.year),
          recordDate: editingRecord.recordDate,
          priceType: editingRecord.priceType,
          dataQuality: editingRecord.dataQuality,
          verified: editingRecord.verified,
          sourceId: editingRecord.sourceId,
          notes: editingRecord.notes,
          isDemoData: false,
        }),
      `Updated price record ${editingRecord.id} in Firestore.`
    );
    setEditingRecord(null);
  };

  const handleToggleVerify = async (rec: PriceRecord) => {
    await runAction(
      () =>
        updatePriceRecord(rec.id, {
          verified: !rec.verified,
          isDemoData: false,
        }),
      rec.verified
        ? `Marked record ${rec.id} as unverified.`
        : `Verified historical price record ${rec.id}.`
    );
  };

  const handleDeletePrice = async (recordId: string) => {
    await runAction(
      () => deletePriceRecord(recordId),
      `Deleted Firestore price record ${recordId}.`
    );
    setConfirmDeleteId(null);
  };

  const handleAddManufacturer = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = slugifyId(mfrName);
    if (!id || !mfrOrigin.trim()) {
      setFeedback({ type: 'error', text: 'Manufacturer name and country of origin are required.' });
      return;
    }
    await runAction(
      () =>
        createManufacturer({
          id,
          name: mfrName,
          countryOfOrigin: mfrOrigin,
          foundedYear: Number(mfrFounded) || 1950,
          segment: mfrSegment,
          description: mfrDesc || `${mfrName} global automotive manufacturer.`,
        }),
      `Added manufacturer ${mfrName} to Firestore.`
    );
    setMfrName('');
    setMfrOrigin('');
    setMfrDesc('');
  };

  const handleAddModel = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = `${slugifyId(modelMfrId)}_${slugifyId(modelName)}`;
    if (!modelName.trim()) {
      setFeedback({ type: 'error', text: 'Car model name is required.' });
      return;
    }
    await runAction(
      () =>
        createCarModel({
          id,
          manufacturerId: modelMfrId,
          name: modelName,
          bodyStyle: modelBodyStyle,
          launchYear: Number(modelLaunchYear) || 2020,
          imageKey: modelImageKey,
          summary: modelSummary || `${modelName} tracked across global markets.`,
        }),
      `Added car model ${modelName} to Firestore.`
    );
    setModelName('');
    setModelSummary('');
  };

  const handleAddVariant = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = `${slugifyId(varModelId)}_${slugifyId(varName)}`;
    if (!varName.trim()) {
      setFeedback({ type: 'error', text: 'Variant name is required.' });
      return;
    }
    await runAction(
      () =>
        createCarVariant({
          id,
          manufacturerId: varMfrId,
          modelId: varModelId,
          name: varName,
          fuelType: varFuel,
          transmission: varTrans || 'Automatic',
          engineSpec: varEngine || 'Standard Powertrain',
          modelYearStart: Number(varStart) || 2020,
          modelYearEnd: Number(varEnd) || 2025,
        }),
      `Added variant ${varName} to Firestore.`
    );
    setVarName('');
  };

  const handleAddCountry = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = ctryCode.trim().toUpperCase();
    const curr = ctryCurrCode.trim().toUpperCase();
    if (!VALIDATION_PATTERNS.countryCode.test(code)) {
      setFeedback({ type: 'error', text: 'Country code must be 2–3 uppercase letters (e.g., FR).' });
      return;
    }
    if (!VALIDATION_PATTERNS.currencyCode.test(curr)) {
      setFeedback({ type: 'error', text: 'Currency code must be 3 uppercase letters (e.g., EUR).' });
      return;
    }
    if (!ctryName.trim()) {
      setFeedback({ type: 'error', text: 'Country name is required.' });
      return;
    }
    await runAction(
      () =>
        createCountry({
          id: code,
          code,
          name: ctryName,
          currencyCode: curr,
          currencySymbol: ctryCurrSym || curr,
          region: ctryRegion || 'Global',
          defaultPriceType: ctryDefaultPriceType,
          taxNote: ctryTaxNote || 'Standard national automotive pricing convention.',
        }),
      `Added country ${ctryName} (${code}) to Firestore.`
    );
    setCtryCode('');
    setCtryName('');
    setCtryCurrCode('');
    setCtryCurrSym('');
    setCtryTaxNote('');
  };

  const handleAddSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!srcName.trim() || !srcPublisher.trim()) {
      setFeedback({ type: 'error', text: 'Source title and publisher are required.' });
      return;
    }
    if (!VALIDATION_PATTERNS.url.test(srcUrl.trim())) {
      setFeedback({ type: 'error', text: 'Source URL must begin with http:// or https://.' });
      return;
    }
    const id = `src_${slugifyId(srcName)}_${Date.now().toString().slice(-3)}`;
    await runAction(
      () =>
        createDataSource({
          id,
          name: srcName,
          url: srcUrl,
          publisher: srcPublisher,
          category: srcCategory,
          reliabilityNote: srcReliability || 'Verified archival reference.',
        }),
      `Added source "${srcName}" to Firestore.`
    );
    setSrcName('');
    setSrcUrl('https://');
    setSrcPublisher('');
    setSrcReliability('');
  };

  const handleSeedStarter = async () => {
    await runAction(async () => {
      await seedStarterCatalogToFirestore();
    }, 'Synchronized starter relational catalogue documents into Firestore.');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* Header & Auth Control */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8 pb-6 border-b border-white/[0.08]">
        <div>
          <p className="text-xs text-[#E5C567] font-medium mb-1.5">
            Firestore Data Governance & Verification
          </p>
          <h1 className="text-4xl font-semibold text-white mb-2">
            Admin Dashboard
          </h1>
          <p className="text-sm text-slate-400 max-w-2xl">
            Manage manufacturers, car models, variants, countries, source URLs, and verified
            historical price records directly in Firebase Firestore.
          </p>
        </div>

        <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-4 flex flex-wrap items-center gap-4">
          {!authReady ? (
            <span className="text-xs text-slate-400">Checking Firebase Auth...</span>
          ) : user ? (
            <>
              <div className="text-xs">
                <p className="font-medium text-white">{user.displayName || user.email}</p>
                <p className="text-slate-400">
                  {user.email} · {isAdmin ? 'Verified Administrator' : 'Standard Viewer'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-[#0E1420] border border-white/12 rounded-md hover:border-white/30 cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#D4AF37] text-[#080C14] rounded-md hover:bg-[#E5C567] transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              Sign In with Google
            </button>
          )}
        </div>
      </div>

      {authError && (
        <div className="mb-6 bg-red-950/40 border border-red-500/40 rounded-lg p-4 text-xs text-red-200">
          {authError}
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className={`mb-6 rounded-lg p-4 text-xs flex items-center justify-between gap-4 border ${
            feedback.type === 'success'
              ? 'bg-emerald-950/35 border-emerald-500/40 text-emerald-200'
              : 'bg-red-950/40 border-red-500/40 text-red-200'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss notification"
            className="text-current opacity-75 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Database Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-5">
          <p className="text-xs text-slate-400 mb-1">Live Firestore Documents</p>
          <p className="text-2xl font-mono tabular-nums font-semibold text-[#E5C567]">
            {liveCounts.totalLive}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {liveCounts.priceRecords} live price records
          </p>
        </div>
        <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-5">
          <p className="text-xs text-slate-400 mb-1">Active Manufacturers / Models</p>
          <p className="text-2xl font-mono tabular-nums font-semibold text-white">
            {dataset.manufacturers.length} / {dataset.carModels.length}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {dataset.carVariants.length} variants tracked
          </p>
        </div>
        <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-5">
          <p className="text-xs text-slate-400 mb-1">Markets & Sources</p>
          <p className="text-2xl font-mono tabular-nums font-semibold text-white">
            {dataset.countries.length} / {dataset.dataSources.length}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {dataset.exchangeRates.length} FX · {dataset.inflationIndices.length} CPI
          </p>
        </div>
        <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-5 flex flex-col justify-between">
          <p className="text-xs text-slate-400 mb-2">Firestore Synchronization</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={loading || busy}
              onClick={() => void refreshData()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#0E1420] border border-white/12 rounded-md hover:border-[#D4AF37]/60 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            {isAdmin && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSeedStarter()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#080C14] bg-[#D4AF37] rounded-md hover:bg-[#E5C567] cursor-pointer disabled:opacity-50"
              >
                <Database className="w-3.5 h-3.5" />
                Seed Starter Docs
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Admin Gate */}
      {!user ? (
        <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-10 text-center">
          <Shield className="w-10 h-10 text-[#D4AF37] mx-auto mb-4" />
          <h2 className="text-2xl font-semibold text-white mb-2">
            Administrator Authentication Required
          </h2>
          <p className="text-sm text-slate-400 max-w-lg mx-auto mb-6">
            Sign in with your verified Google account to add manufacturers, models, variants,
            countries, source URLs, and manage or verify historical price records in Firestore.
          </p>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold bg-[#D4AF37] text-[#080C14] rounded-md hover:bg-[#E5C567] transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            Sign In with Google
          </button>
        </div>
      ) : !isAdmin ? (
        <div className="bg-[#121A29] border border-white/[0.08] rounded-lg p-10 text-center">
          <Shield className="w-10 h-10 text-amber-400 mx-auto mb-4" />
          <h2 className="text-2xl font-semibold text-white mb-2">
            Read-Only Account ({user.email})
          </h2>
          <p className="text-sm text-slate-400 max-w-lg mx-auto">
            Your account is authenticated as a standard viewer. Firestore write and verification
            permissions are restricted to authorized AUTOCHRONICLE administrators.
          </p>
        </div>
      ) : (
        <>
          {/* Admin Section Tabs */}
          <div className="flex flex-wrap items-center gap-2 mb-8">
            {[
              { id: 'prices' as const, label: 'Historical Price Records' },
              { id: 'catalog' as const, label: 'Manufacturers, Models & Variants' },
              { id: 'markets' as const, label: 'Countries & Data Sources' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-[#D4AF37] text-[#080C14]'
                    : 'bg-[#121A29] text-slate-300 border border-white/10 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* TAB 1: PRICE RECORDS MANAGEMENT */}
          {activeTab === 'prices' && (
            <div className="space-y-8">
              {/* Add Price Record Form */}
              <form
                onSubmit={handleAddPrice}
                className="bg-[#121A29] border border-white/[0.08] rounded-lg p-6"
              >
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-2xl font-semibold text-white">
                    Add Historical Price Record
                  </h2>
                  <span className="text-xs text-slate-400">
                    Writes directly to Firestore price_records
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                  <label className="block">
                    <span className="block text-xs text-slate-400 mb-1">Manufacturer</span>
                    <select
                      value={prMfrId}
                      onChange={(e) => {
                        const nextMfr = e.target.value;
                        setPrMfrId(nextMfr);
                        const firstModel = dataset.carModels.find(
                          (m) => m.manufacturerId === nextMfr
                        );
                        if (firstModel) {
                          setPrModelId(firstModel.id);
                          const firstVar = dataset.carVariants.find(
                            (v) => v.modelId === firstModel.id
                          );
                          if (firstVar) setPrVariantId(firstVar.id);
                        }
                      }}
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                    >
                      {dataset.manufacturers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="block text-xs text-slate-400 mb-1">Model</span>
                    <select
                      value={prModelId}
                      onChange={(e) => {
                        const nextModel = e.target.value;
                        setPrModelId(nextModel);
                        const firstVar = dataset.carVariants.find((v) => v.modelId === nextModel);
                        if (firstVar) setPrVariantId(firstVar.id);
                      }}
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                    >
                      {modelsForPrMfr.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="block text-xs text-slate-400 mb-1">Variant</span>
                    <select
                      value={prVariantId}
                      onChange={(e) => setPrVariantId(e.target.value)}
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                    >
                      {variantsForPrModel.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="block text-xs text-slate-400 mb-1">Country</span>
                    <select
                      value={prCountryId}
                      onChange={(e) => setPrCountryId(e.target.value)}
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                    >
                      {dataset.countries.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.currencyCode})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="block text-xs text-slate-400 mb-1">Year</span>
                    <input
                      type="number"
                      min={1950}
                      max={2035}
                      required
                      value={prYear}
                      onChange={(e) => setPrYear(e.target.value)}
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm font-mono text-white"
                    />
                  </label>

                  <label className="block">
                    <span className="block text-xs text-slate-400 mb-1">
                      Record Date (YYYY-MM-DD)
                    </span>
                    <input
                      type="date"
                      required
                      value={prDate}
                      onChange={(e) => setPrDate(e.target.value)}
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm font-mono text-white"
                    />
                  </label>

                  <label className="block">
                    <span className="block text-xs text-slate-400 mb-1">Local Price Amount</span>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      required
                      value={prAmount}
                      onChange={(e) => setPrAmount(e.target.value)}
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm font-mono text-white"
                    />
                  </label>

                  <label className="block">
                    <span className="block text-xs text-slate-400 mb-1">Price Basis</span>
                    <select
                      value={prPriceType}
                      onChange={(e) => setPrPriceType(e.target.value as PriceType)}
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                    >
                      <option value="ex_showroom">Ex-Showroom</option>
                      <option value="on_road">On-Road (Inc. Taxes & Reg.)</option>
                      <option value="msrp_base">Base MSRP (Excl. Tax)</option>
                    </select>
                  </label>

                  <label className="block">
                    <span className="block text-xs text-slate-400 mb-1">Data Classification</span>
                    <select
                      value={prQuality}
                      onChange={(e) => setPrQuality(e.target.value as DataQuality)}
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                    >
                      <option value="actual_recorded">Actual Recorded</option>
                      <option value="estimate">Estimated Reference</option>
                      <option value="unavailable">Data Unavailable</option>
                    </select>
                  </label>

                  <label className="block lg:col-span-2">
                    <span className="block text-xs text-slate-400 mb-1">Source Attribution</span>
                    <select
                      value={prSourceId}
                      onChange={(e) => setPrSourceId(e.target.value)}
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                    >
                      {dataset.dataSources.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex items-center gap-2.5 pt-5 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prVerified}
                      onChange={(e) => setPrVerified(e.target.checked)}
                      className="accent-[#D4AF37] w-4 h-4"
                    />
                    Mark as verified historical price
                  </label>
                </div>

                <div className="flex flex-col sm:flex-row gap-4 items-end">
                  <label className="block flex-1 w-full">
                    <span className="block text-xs text-slate-400 mb-1">
                      Archival Notes / Trim Context
                    </span>
                    <input
                      type="text"
                      maxLength={400}
                      value={prNotes}
                      onChange={(e) => setPrNotes(e.target.value)}
                      placeholder="Optional context (e.g., Launch press release MSRP excluding destination)"
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white placeholder:text-slate-500"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#D4AF37] text-[#080C14] rounded-md hover:bg-[#E5C567] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    Save Price Record
                  </button>
                </div>
              </form>

              {/* Inline Edit Price Modal/Panel */}
              {editingRecord && (
                <form
                  onSubmit={handleSaveEditPrice}
                  className="bg-[#172033] border border-[#D4AF37]/50 rounded-lg p-6"
                >
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-white">
                      Edit Price Record · <span className="font-mono text-sm">{editingRecord.id}</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => setEditingRecord(null)}
                      className="text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                    <label className="block">
                      <span className="block text-xs text-slate-300 mb-1">Price Amount</span>
                      <input
                        type="number"
                        step="any"
                        required
                        value={editingRecord.priceAmount}
                        onChange={(e) =>
                          setEditingRecord({
                            ...editingRecord,
                            priceAmount: Number(e.target.value),
                          })
                        }
                        className="w-full bg-[#0E1420] border border-white/15 rounded-md px-3 py-2 text-sm font-mono text-white"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-xs text-slate-300 mb-1">Year</span>
                      <input
                        type="number"
                        required
                        value={editingRecord.year}
                        onChange={(e) =>
                          setEditingRecord({
                            ...editingRecord,
                            year: Number(e.target.value),
                          })
                        }
                        className="w-full bg-[#0E1420] border border-white/15 rounded-md px-3 py-2 text-sm font-mono text-white"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-xs text-slate-300 mb-1">Record Date</span>
                      <input
                        type="date"
                        required
                        value={editingRecord.recordDate}
                        onChange={(e) =>
                          setEditingRecord({
                            ...editingRecord,
                            recordDate: e.target.value,
                          })
                        }
                        className="w-full bg-[#0E1420] border border-white/15 rounded-md px-3 py-2 text-sm font-mono text-white"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-xs text-slate-300 mb-1">Price Basis</span>
                      <select
                        value={editingRecord.priceType}
                        onChange={(e) =>
                          setEditingRecord({
                            ...editingRecord,
                            priceType: e.target.value as PriceType,
                          })
                        }
                        className="w-full bg-[#0E1420] border border-white/15 rounded-md px-3 py-2 text-sm text-white"
                      >
                        <option value="ex_showroom">Ex-Showroom</option>
                        <option value="on_road">On-Road</option>
                        <option value="msrp_base">Base MSRP</option>
                      </select>
                    </label>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingRecord.verified}
                        onChange={(e) =>
                          setEditingRecord({ ...editingRecord, verified: e.target.checked })
                        }
                        className="accent-[#D4AF37]"
                      />
                      Verified historical price
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingRecord(null)}
                        className="px-4 py-2 text-xs text-slate-300 hover:text-white cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={busy}
                        className="px-4 py-2 text-xs font-semibold bg-[#D4AF37] text-[#080C14] rounded-md hover:bg-[#E5C567] cursor-pointer"
                      >
                        Update Record
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* Price Records Table */}
              <div className="bg-[#121A29] border border-white/[0.08] rounded-lg overflow-hidden">
                <div className="px-6 py-4 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h3 className="text-base font-semibold text-white">
                    Manage & Verify Price Records ({filteredPrices.length})
                  </h3>
                  <input
                    type="text"
                    value={priceSearch}
                    onChange={(e) => setPriceSearch(e.target.value)}
                    placeholder="Filter records by car, country, or year..."
                    className="bg-[#0E1420] border border-white/12 rounded-md px-3 py-1.5 text-xs text-white placeholder:text-slate-500 w-full sm:w-72"
                  />
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm text-left">
                    <thead>
                      <tr className="border-b border-white/[0.08] text-xs text-slate-400 bg-[#0E1420]/70">
                        <th className="py-3 px-5 font-medium">Vehicle</th>
                        <th className="py-3 px-5 font-medium">Market & Year</th>
                        <th className="py-3 px-5 font-medium text-right">Price</th>
                        <th className="py-3 px-5 font-medium">Basis & Status</th>
                        <th className="py-3 px-5 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {filteredPrices.slice(0, 40).map((rec) => {
                        const mfr = dataset.manufacturers.find((m) => m.id === rec.manufacturerId);
                        const model = dataset.carModels.find((m) => m.id === rec.modelId);
                        const country = dataset.countries.find((c) => c.id === rec.countryId);

                        return (
                          <tr key={rec.id} className="hover:bg-white/[0.02]">
                            <td className="py-3 px-5">
                              <p className="font-medium text-white">
                                {mfr?.name} {model?.name}
                              </p>
                              <p className="text-xs text-slate-400 font-mono">{rec.id}</p>
                            </td>
                            <td className="py-3 px-5 font-mono tabular-nums text-slate-200">
                              {country?.code ?? rec.countryId} · {rec.year}
                            </td>
                            <td className="py-3 px-5 font-mono tabular-nums text-right text-white">
                              {rec.dataQuality === 'unavailable'
                                ? 'Unavailable'
                                : formatCurrency(rec.priceAmount, rec.currencyCode)}
                            </td>
                            <td className="py-3 px-5 text-xs text-slate-300">
                              {PRICE_TYPE_LABELS[rec.priceType]} ·{' '}
                              <span
                                className={rec.verified ? 'text-emerald-400' : 'text-amber-400'}
                              >
                                {rec.verified ? 'Verified' : 'Unverified'}
                              </span>{' '}
                              · {rec.isDemoData ? 'DEMO' : 'LIVE'}
                            </td>
                            <td className="py-3 px-5 text-right whitespace-nowrap space-x-2">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleToggleVerify(rec)}
                                title={rec.verified ? 'Mark unverified' : 'Verify price'}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-emerald-300 hover:bg-white/[0.06] rounded cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                {rec.verified ? 'Unverify' : 'Verify'}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => setEditingRecord(rec)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-[#E5C567] hover:bg-white/[0.06] rounded cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                Edit
                              </button>
                              {confirmDeleteId === rec.id ? (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleDeletePrice(rec.id)}
                                  className="px-2.5 py-1 text-xs font-semibold text-red-200 bg-red-900/60 rounded cursor-pointer"
                                >
                                  Confirm Delete
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => setConfirmDeleteId(rec.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-red-400 hover:bg-white/[0.06] rounded cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  Delete
                                </button>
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
          )}

          {/* TAB 2: MANUFACTURERS, MODELS & VARIANTS */}
          {activeTab === 'catalog' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Add Manufacturer */}
              <form
                onSubmit={handleAddManufacturer}
                className="bg-[#121A29] border border-white/[0.08] rounded-lg p-6 space-y-4"
              >
                <h2 className="text-2xl font-semibold text-white">Add Manufacturer</h2>
                <label className="block">
                  <span className="block text-xs text-slate-400 mb-1">Manufacturer Name</span>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={mfrName}
                    onChange={(e) => setMfrName(e.target.value)}
                    placeholder="e.g., Porsche"
                    className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs text-slate-400 mb-1">Country of Origin</span>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={mfrOrigin}
                    onChange={(e) => setMfrOrigin(e.target.value)}
                    placeholder="e.g., Germany"
                    className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="block text-xs text-slate-400 mb-1">Founded Year</span>
                    <input
                      type="number"
                      required
                      value={mfrFounded}
                      onChange={(e) => setMfrFounded(e.target.value)}
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm font-mono text-white"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-xs text-slate-400 mb-1">Segment</span>
                    <select
                      value={mfrSegment}
                      onChange={(e) => setMfrSegment(e.target.value as ManufacturerSegment)}
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                    >
                      <option value="Mass Market">Mass Market</option>
                      <option value="Premium">Premium</option>
                      <option value="Luxury">Luxury</option>
                      <option value="Electric">Electric</option>
                    </select>
                  </label>
                </div>
                <label className="block">
                  <span className="block text-xs text-slate-400 mb-1">Description</span>
                  <textarea
                    rows={3}
                    maxLength={400}
                    value={mfrDesc}
                    onChange={(e) => setMfrDesc(e.target.value)}
                    placeholder="Brief manufacturer background..."
                    className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 text-xs font-semibold bg-[#D4AF37] text-[#080C14] rounded-md hover:bg-[#E5C567] cursor-pointer disabled:opacity-50"
                >
                  Save Manufacturer
                </button>
              </form>

              {/* Add Car Model */}
              <form
                onSubmit={handleAddModel}
                className="bg-[#121A29] border border-white/[0.08] rounded-lg p-6 space-y-4"
              >
                <h2 className="text-2xl font-semibold text-white">Add Car Model</h2>
                <label className="block">
                  <span className="block text-xs text-slate-400 mb-1">Manufacturer</span>
                  <select
                    value={modelMfrId}
                    onChange={(e) => setModelMfrId(e.target.value)}
                    className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                  >
                    {dataset.manufacturers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="block text-xs text-slate-400 mb-1">Model Name</span>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={modelName}
                    onChange={(e) => setModelName(e.target.value)}
                    placeholder="e.g., Land Cruiser"
                    className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="block text-xs text-slate-400 mb-1">Body Style</span>
                    <select
                      value={modelBodyStyle}
                      onChange={(e) => setModelBodyStyle(e.target.value as CarBodyStyle)}
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                    >
                      <option value="Sedan">Sedan</option>
                      <option value="SUV">SUV</option>
                      <option value="Hatchback">Hatchback</option>
                      <option value="Coupe">Coupe</option>
                      <option value="Pickup">Pickup</option>
                      <option value="Electric Fastback">Electric Fastback</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="block text-xs text-slate-400 mb-1">Launch Year</span>
                    <input
                      type="number"
                      required
                      value={modelLaunchYear}
                      onChange={(e) => setModelLaunchYear(e.target.value)}
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm font-mono text-white"
                    />
                  </label>
                </div>
                <label className="block">
                  <span className="block text-xs text-slate-400 mb-1">Studio Photography Style</span>
                  <select
                    value={modelImageKey}
                    onChange={(e) => setModelImageKey(e.target.value as ImageKey)}
                    className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                  >
                    <option value="executive">Executive Sedan Studio</option>
                    <option value="electric">Electric Fastback Studio</option>
                    <option value="suv">Compact SUV Studio</option>
                    <option value="heritage">Heritage Archive Sedan</option>
                    <option value="hero">Grand Tourer Gallery</option>
                  </select>
                </label>
                <label className="block">
                  <span className="block text-xs text-slate-400 mb-1">Model Summary</span>
                  <textarea
                    rows={2}
                    maxLength={360}
                    value={modelSummary}
                    onChange={(e) => setModelSummary(e.target.value)}
                    placeholder="Concise market significance..."
                    className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 text-xs font-semibold bg-[#D4AF37] text-[#080C14] rounded-md hover:bg-[#E5C567] cursor-pointer disabled:opacity-50"
                >
                  Save Car Model
                </button>
              </form>

              {/* Add Variant */}
              <form
                onSubmit={handleAddVariant}
                className="bg-[#121A29] border border-white/[0.08] rounded-lg p-6 space-y-4"
              >
                <h2 className="text-2xl font-semibold text-white">Add Car Variant</h2>
                <label className="block">
                  <span className="block text-xs text-slate-400 mb-1">Manufacturer</span>
                  <select
                    value={varMfrId}
                    onChange={(e) => {
                      const next = e.target.value;
                      setVarMfrId(next);
                      const first = dataset.carModels.find((m) => m.manufacturerId === next);
                      if (first) setVarModelId(first.id);
                    }}
                    className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                  >
                    {dataset.manufacturers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="block text-xs text-slate-400 mb-1">Car Model</span>
                  <select
                    value={varModelId}
                    onChange={(e) => setVarModelId(e.target.value)}
                    className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                  >
                    {modelsForVarMfr.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="block text-xs text-slate-400 mb-1">Variant / Trim Name</span>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={varName}
                    onChange={(e) => setVarName(e.target.value)}
                    placeholder="e.g., XSE Hybrid AWD"
                    className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="block text-xs text-slate-400 mb-1">Fuel Type</span>
                    <select
                      value={varFuel}
                      onChange={(e) => setVarFuel(e.target.value as FuelType)}
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                    >
                      <option value="Petrol">Petrol</option>
                      <option value="Diesel">Diesel</option>
                      <option value="Hybrid">Hybrid</option>
                      <option value="Electric">Electric</option>
                      <option value="CNG">CNG</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="block text-xs text-slate-400 mb-1">Transmission</span>
                    <input
                      type="text"
                      maxLength={60}
                      value={varTrans}
                      onChange={(e) => setVarTrans(e.target.value)}
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                    />
                  </label>
                </div>
                <label className="block">
                  <span className="block text-xs text-slate-400 mb-1">Engine / Battery Spec</span>
                  <input
                    type="text"
                    maxLength={100}
                    value={varEngine}
                    onChange={(e) => setVarEngine(e.target.value)}
                    className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="block text-xs text-slate-400 mb-1">Start Year</span>
                    <input
                      type="number"
                      value={varStart}
                      onChange={(e) => setVarStart(e.target.value)}
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm font-mono text-white"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-xs text-slate-400 mb-1">End Year</span>
                    <input
                      type="number"
                      value={varEnd}
                      onChange={(e) => setVarEnd(e.target.value)}
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm font-mono text-white"
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 text-xs font-semibold bg-[#D4AF37] text-[#080C14] rounded-md hover:bg-[#E5C567] cursor-pointer disabled:opacity-50"
                >
                  Save Variant
                </button>
              </form>
            </div>
          )}

          {/* TAB 3: COUNTRIES & DATA SOURCES */}
          {activeTab === 'markets' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Add Country */}
              <form
                onSubmit={handleAddCountry}
                className="bg-[#121A29] border border-white/[0.08] rounded-lg p-6 space-y-4"
              >
                <h2 className="text-2xl font-semibold text-white">Add Country Information</h2>
                <div className="grid grid-cols-2 gap-4">
                  <label className="block">
                    <span className="block text-xs text-slate-400 mb-1">ISO Code (2–3 chars)</span>
                    <input
                      type="text"
                      required
                      maxLength={3}
                      value={ctryCode}
                      onChange={(e) => setCtryCode(e.target.value.toUpperCase())}
                      placeholder="e.g., FR"
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm font-mono text-white"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-xs text-slate-400 mb-1">Country Name</span>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={ctryName}
                      onChange={(e) => setCtryName(e.target.value)}
                      placeholder="e.g., France"
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-xs text-slate-400 mb-1">Currency Code</span>
                    <input
                      type="text"
                      required
                      maxLength={3}
                      value={ctryCurrCode}
                      onChange={(e) => setCtryCurrCode(e.target.value.toUpperCase())}
                      placeholder="e.g., EUR"
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm font-mono text-white"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-xs text-slate-400 mb-1">Currency Symbol</span>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={ctryCurrSym}
                      onChange={(e) => setCtryCurrSym(e.target.value)}
                      placeholder="e.g., €"
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-xs text-slate-400 mb-1">Region</span>
                    <input
                      type="text"
                      maxLength={60}
                      value={ctryRegion}
                      onChange={(e) => setCtryRegion(e.target.value)}
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-xs text-slate-400 mb-1">Default Price Basis</span>
                    <select
                      value={ctryDefaultPriceType}
                      onChange={(e) => setCtryDefaultPriceType(e.target.value as PriceType)}
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                    >
                      <option value="ex_showroom">Ex-Showroom</option>
                      <option value="on_road">On-Road</option>
                      <option value="msrp_base">Base MSRP</option>
                    </select>
                  </label>
                </div>
                <label className="block">
                  <span className="block text-xs text-slate-400 mb-1">Tax & Duty Convention</span>
                  <textarea
                    rows={3}
                    maxLength={300}
                    value={ctryTaxNote}
                    onChange={(e) => setCtryTaxNote(e.target.value)}
                    placeholder="Explain VAT/GST, registration, or malus tax inclusion..."
                    className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 text-xs font-semibold bg-[#D4AF37] text-[#080C14] rounded-md hover:bg-[#E5C567] cursor-pointer disabled:opacity-50"
                >
                  Save Country
                </button>
              </form>

              {/* Add Data Source URL */}
              <form
                onSubmit={handleAddSource}
                className="bg-[#121A29] border border-white/[0.08] rounded-lg p-6 space-y-4"
              >
                <h2 className="text-2xl font-semibold text-white">Add Source URL</h2>
                <label className="block">
                  <span className="block text-xs text-slate-400 mb-1">Source Title</span>
                  <input
                    type="text"
                    required
                    maxLength={140}
                    value={srcName}
                    onChange={(e) => setSrcName(e.target.value)}
                    placeholder="e.g., BMW Group Germany 2025 Price List PDF"
                    className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs text-slate-400 mb-1">Archival Source URL</span>
                  <input
                    type="url"
                    required
                    maxLength={400}
                    value={srcUrl}
                    onChange={(e) => setSrcUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm font-mono text-white"
                  />
                </label>
                <div className="grid grid-cols-2 gap-4">
                  <label className="block">
                    <span className="block text-xs text-slate-400 mb-1">Publisher</span>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={srcPublisher}
                      onChange={(e) => setSrcPublisher(e.target.value)}
                      placeholder="e.g., BMW AG PressClub"
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-xs text-slate-400 mb-1">Category</span>
                    <select
                      value={srcCategory}
                      onChange={(e) => setSrcCategory(e.target.value as SourceCategory)}
                      className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                    >
                      <option value="OEM Official">OEM Official</option>
                      <option value="Government Archive">Government Archive</option>
                      <option value="Central Bank FX">Central Bank FX</option>
                      <option value="Statistical Bureau CPI">Statistical Bureau CPI</option>
                      <option value="Automotive Press">Automotive Press</option>
                    </select>
                  </label>
                </div>
                <label className="block">
                  <span className="block text-xs text-slate-400 mb-1">Reliability Note</span>
                  <textarea
                    rows={3}
                    maxLength={300}
                    value={srcReliability}
                    onChange={(e) => setSrcReliability(e.target.value)}
                    placeholder="Note archival verification methodology..."
                    className="w-full bg-[#0E1420] border border-white/12 rounded-md px-3 py-2 text-sm text-white"
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 text-xs font-semibold bg-[#D4AF37] text-[#080C14] rounded-md hover:bg-[#E5C567] cursor-pointer disabled:opacity-50"
                >
                  Save Data Source
                </button>
              </form>
            </div>
          )}
        </>
      )}
    </div>
  );
};
