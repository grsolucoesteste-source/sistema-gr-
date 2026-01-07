
"use client";

import * as React from "react";
import { db } from "@/lib/firebase";
import { collection, getDocs, limit, query, where, doc, getDoc } from "firebase/firestore";
import type { CompanySettings, Store as StoreType } from "@/lib/types";
import {
  APP_NAME,
  CURRENCY_CODE,
  CURRENCY_LOCALE,
  DEFAULT_MAX_INSTALLMENTS,
  DEFAULT_PIX_DISCOUNT_PCT,
  FREE_SHIPPING_THRESHOLD,
} from "@/lib/constants";
import { useAuth } from "./auth-context";

type StorePrefs = {
  currencyLocale: string;
  currencyCode: string;
  pixDiscountPct: number;
  maxInstallments: number;
  freeShippingThreshold: number;
};

export interface StoreState {
  selectedStore: StoreType | null;
  availableStores: StoreType[];
  loadingStores: boolean;
  setSelectedStore: (store: StoreType | null) => void;
  clearSelectedStore: () => void;
  refreshAvailableStores: () => Promise<void>;
}

const DEFAULT_PREFS: StorePrefs = {
  currencyLocale: CURRENCY_LOCALE,
  currencyCode: CURRENCY_CODE,
  pixDiscountPct: DEFAULT_PIX_DISCOUNT_PCT,
  maxInstallments: DEFAULT_MAX_INSTALLMENTS,
  freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
};

const STORE_STORAGE_KEY = "vendarapida-selected-store";

export const StoreContext = React.createContext<StoreState | undefined>(undefined);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [selectedStore, setSelectedStoreState] = React.useState<StoreType | null>(null);
  const [availableStores, setAvailableStores] = React.useState<StoreType[]>([]);
  const [loadingStores, setLoadingStores] = React.useState(true);

  // Load selected store from localStorage on initial mount
  React.useEffect(() => {
    try {
      const storedStore = localStorage.getItem(STORE_STORAGE_KEY);
      if (storedStore) {
        setSelectedStoreState(JSON.parse(storedStore));
      }
    } catch (e) {
      console.error("Failed to load selected store from localStorage", e);
      localStorage.removeItem(STORE_STORAGE_KEY);
    }
  }, []);

  const setSelectedStore = (store: StoreType | null) => {
    setSelectedStoreState(store);
    if (store) {
      localStorage.setItem(STORE_STORAGE_KEY, JSON.stringify(store));
    } else {
      localStorage.removeItem(STORE_STORAGE_KEY);
    }
  };

  const clearSelectedStore = () => {
    setSelectedStoreState(null);
    localStorage.removeItem(STORE_STORAGE_KEY);
  };
  
  const refreshAvailableStores = React.useCallback(async () => {
    if (!user) {
        setAvailableStores([]);
        setLoadingStores(false);
        return;
    }
    setLoadingStores(true);
    try {
      // In a real app, this query would be more complex, probably based on a user's permissions subcollection
      const storesQuery = query(collection(db, "stores"), where("ownerUserId", "==", user.uid));
      const snapshot = await getDocs(storesQuery);
      const stores = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as StoreType));
      setAvailableStores(stores);
      
      // If a store was selected but is no longer in the available list, clear it
      if (selectedStore && !stores.some(s => s.id === selectedStore.id)) {
        clearSelectedStore();
      }

    } catch (error) {
      console.error("Error fetching available stores:", error);
      setAvailableStores([]);
    } finally {
      setLoadingStores(false);
    }
  }, [user, selectedStore]);


  React.useEffect(() => {
    refreshAvailableStores();
  }, [user, refreshAvailableStores]);


  const value: StoreState = {
    selectedStore,
    availableStores,
    loadingStores,
    setSelectedStore,
    clearSelectedStore,
    refreshAvailableStores,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = React.useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used within a StoreProvider");
  return ctx;
}
