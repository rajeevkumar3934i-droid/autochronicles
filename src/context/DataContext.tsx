import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { AutochronicleDataset } from '../types/autochronicle';
import { DEMO_DATASET } from '../data/demoData';
import { auth, googleProvider } from '../lib/firebase';
import {
  checkIsUserAdmin,
  loadMergedDataset,
  LoadDatasetResult,
  syncUserProfile,
} from '../lib/firestoreService';

interface DataContextValue {
  dataset: AutochronicleDataset;
  liveCounts: LoadDatasetResult['liveCounts'];
  loading: boolean;
  error: string | null;
  refreshData: () => Promise<void>;
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
}

const DEFAULT_COUNTS: LoadDatasetResult['liveCounts'] = {
  countries: 0,
  manufacturers: 0,
  carModels: 0,
  carVariants: 0,
  priceRecords: 0,
  exchangeRates: 0,
  inflationIndices: 0,
  dataSources: 0,
  totalLive: 0,
};

const DataContext = createContext<DataContextValue | null>(null);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [dataset, setDataset] = useState<AutochronicleDataset>(DEMO_DATASET);
  const [liveCounts, setLiveCounts] = useState<LoadDatasetResult['liveCounts']>(DEFAULT_COUNTS);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const refreshData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await loadMergedDataset();
      setDataset(result.dataset);
      setLiveCounts(result.liveCounts);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sync live Firestore records.';
      setError(msg);
      // Keep demonstration dataset interactive even if rules aren't deployed yet
      setDataset(DEMO_DATASET);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          const { role } = await syncUserProfile();
          const adminConfirmed = role === 'admin' || (await checkIsUserAdmin());
          setIsAdmin(adminConfirmed);
        } catch {
          const adminConfirmed = await checkIsUserAdmin();
          setIsAdmin(adminConfirmed);
        }
      } else {
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (authReady) {
      void refreshData();
    }
  }, [authReady, refreshData]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setAuthError(msg);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    try {
      await signOut(auth);
      setIsAdmin(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-out failed.';
      setAuthError(msg);
    }
  }, []);

  return (
    <DataContext.Provider
      value={{
        dataset,
        liveCounts,
        loading,
        error,
        refreshData,
        user,
        authReady,
        isAdmin,
        authError,
        signInWithGoogle,
        signOutUser,
      }}
    >
      {children}
    </DataContext.Provider>
  );
};

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within a DataProvider');
  return ctx;
}
