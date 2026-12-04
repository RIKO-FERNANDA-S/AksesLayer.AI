// contexts/EmergencyContext.tsx
"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useSyncExternalStore,
} from "react";

export type EmergencyStatus = "idle" | "bmkg_auto" | "rt_manual";
export type CitizenCheckinStatus = "BELUM_LAPOR" | "BUTUH_BANTUAN" | "AMAN";

export interface CitizenCheckinRecord {
  familyCode: string;
  status: CitizenCheckinStatus;
  updatedAt: string;
  streetAddress?: string;
}

export interface EmergencyState {
  status: EmergencyStatus;
  message: string;
  triggeredAt: string | null;
  checkins: Record<string, CitizenCheckinRecord>;
}

const EMERGENCY_STORAGE_KEY = "sikawal_emergency_state_v1";
const EMERGENCY_SYNC_EVENT = "sikawal-emergency-sync";

const DEFAULT_BMKG_MESSAGE =
  "PERINGATAN DINI GEMPA (OTOMATIS PARALEL BMKG): Potensi guncangan terdeteksi di wilayah sekitar. Segera lindungi kepala, ikuti jalur keluar yang sudah dirapikan, dan menuju titik kumpul aman!";

const DEFAULT_RT_MESSAGE =
  "PERINGATAN DARURAT RT: Relawan sedang bersiaga di posko gang. Harap segera keluar rumah dengan tenang atau tekan tombol Saya Butuh Bantuan.";

const INITIAL_EMERGENCY_STATE: EmergencyState = {
  status: "idle",
  message: "",
  triggeredAt: null,
  checkins: {},
};

let cachedRawSnapshot: string | null = null;
let cachedParsedSnapshot: EmergencyState = INITIAL_EMERGENCY_STATE;

function getEmergencySnapshot(): EmergencyState {
  if (typeof window === "undefined") return INITIAL_EMERGENCY_STATE;
  try {
    const raw = window.localStorage.getItem(EMERGENCY_STORAGE_KEY);
    if (!raw) {
      cachedRawSnapshot = null;
      cachedParsedSnapshot = INITIAL_EMERGENCY_STATE;
      return INITIAL_EMERGENCY_STATE;
    }
    if (raw === cachedRawSnapshot) {
      return cachedParsedSnapshot;
    }
    const parsed = JSON.parse(raw) as Partial<EmergencyState>;
    const validStatus: EmergencyStatus =
      parsed.status === "bmkg_auto" || parsed.status === "rt_manual"
        ? parsed.status
        : "idle";
    cachedRawSnapshot = raw;
    cachedParsedSnapshot = {
      status: validStatus,
      message: typeof parsed.message === "string" ? parsed.message : "",
      triggeredAt:
        typeof parsed.triggeredAt === "string" ? parsed.triggeredAt : null,
      checkins:
        parsed.checkins && typeof parsed.checkins === "object"
          ? parsed.checkins
          : {},
    };
    return cachedParsedSnapshot;
  } catch {
    return INITIAL_EMERGENCY_STATE;
  }
}

function getServerEmergencySnapshot(): EmergencyState {
  return INITIAL_EMERGENCY_STATE;
}

function subscribeEmergency(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === EMERGENCY_STORAGE_KEY) callback();
  };
  const onLocalSync = () => callback();
  window.addEventListener("storage", onStorage);
  window.addEventListener(EMERGENCY_SYNC_EVENT, onLocalSync);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(EMERGENCY_SYNC_EVENT, onLocalSync);
  };
}

function subscribeHydration(): () => void {
  return () => {};
}

function writeStoredEmergencyState(next: EmergencyState): void {
  if (typeof window === "undefined") return;
  try {
    const raw = JSON.stringify(next);
    cachedRawSnapshot = raw;
    cachedParsedSnapshot = next;
    window.localStorage.setItem(EMERGENCY_STORAGE_KEY, raw);
    window.dispatchEvent(new CustomEvent(EMERGENCY_SYNC_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

interface EmergencyContextValue {
  emergency: EmergencyState;
  hydrated: boolean;
  triggerBmkgAuto: () => void;
  triggerRtManual: (customMessage?: string) => void;
  deactivateEmergency: () => void;
  setCitizenCheckin: (
    familyCode: string,
    status: CitizenCheckinStatus,
    streetAddress?: string
  ) => void;
  getCitizenCheckin: (familyCode?: string | null) => CitizenCheckinStatus;
}

const EmergencyContext = createContext<EmergencyContextValue | null>(null);

export function EmergencyProvider({ children }: { children: React.ReactNode }) {
  const emergency = useSyncExternalStore(
    subscribeEmergency,
    getEmergencySnapshot,
    getServerEmergencySnapshot
  );
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false
  );

  const triggerBmkgAuto = useCallback(() => {
    writeStoredEmergencyState({
      status: "bmkg_auto",
      message: DEFAULT_BMKG_MESSAGE,
      triggeredAt: new Date().toISOString(),
      checkins: {},
    });
  }, []);

  const triggerRtManual = useCallback((customMessage?: string) => {
    const msg = (customMessage || "").trim() || DEFAULT_RT_MESSAGE;
    writeStoredEmergencyState({
      status: "rt_manual",
      message: msg,
      triggeredAt: new Date().toISOString(),
      checkins: {},
    });
  }, []);

  const deactivateEmergency = useCallback(() => {
    writeStoredEmergencyState(INITIAL_EMERGENCY_STATE);
  }, []);

  const setCitizenCheckin = useCallback(
    (
      familyCode: string,
      status: CitizenCheckinStatus,
      streetAddress?: string
    ) => {
      const code = familyCode.trim().toUpperCase();
      if (!code) return;
      const current = getEmergencySnapshot();
      writeStoredEmergencyState({
        ...current,
        checkins: {
          ...current.checkins,
          [code]: {
            familyCode: code,
            status,
            updatedAt: new Date().toISOString(),
            streetAddress,
          },
        },
      });
    },
    []
  );

  const getCitizenCheckin = useCallback(
    (familyCode?: string | null): CitizenCheckinStatus => {
      if (!familyCode) return "BELUM_LAPOR";
      const code = familyCode.trim().toUpperCase();
      return emergency.checkins[code]?.status || "BELUM_LAPOR";
    },
    [emergency.checkins]
  );

  return (
    <EmergencyContext.Provider
      value={{
        emergency,
        hydrated,
        triggerBmkgAuto,
        triggerRtManual,
        deactivateEmergency,
        setCitizenCheckin,
        getCitizenCheckin,
      }}
    >
      {children}
    </EmergencyContext.Provider>
  );
}

export function useEmergency() {
  const ctx = useContext(EmergencyContext);
  if (!ctx) {
    throw new Error("useEmergency must be used inside EmergencyProvider");
  }
  return ctx;
}
