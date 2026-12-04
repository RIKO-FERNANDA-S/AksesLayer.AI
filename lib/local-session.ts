// lib/local-session.ts

export type LocalSessionRole = "WARGA" | "RT" | "BPBD";

export interface LocalSessionInfo {
  role: LocalSessionRole;
  redirectTo: string;
  loggedInAt: string;
}

export const SIKAWAL_LOCAL_SESSION_KEY = "sikawal_local_session_v1";
export const WARGA_OFFLINE_CACHE_KEY = "kawal_ai_household_offline_cache_v2";
export const FAMILY_PIN_HINTS_KEY = "sikawal_family_pin_hints_v1";

const VALID_ROLE_ROUTES: Record<LocalSessionRole, string[]> = {
  WARGA: ["/warga", "/warga/periksa", "/warga/panduan", "/warga/catatan", "/warga/riwayat", "/warga/pengaturan"],
  RT: ["/dashboard/rt", "/dashboard/rt/peta", "/dashboard/rt/prioritas", "/dashboard/rt/laporan"],
  BPBD: ["/dashboard/bpbd", "/dashboard/bpbd/analitik", "/dashboard/bpbd/klaster"],
};

function getDefaultRouteForRole(role: LocalSessionRole): string {
  if (role === "RT") return "/dashboard/rt";
  if (role === "BPBD") return "/dashboard/bpbd";
  return "/warga";
}

function normalizeRoleRoute(role: LocalSessionRole, route?: string): string {
  if (route && VALID_ROLE_ROUTES[role].includes(route)) {
    return route;
  }
  return getDefaultRouteForRole(role);
}

export function saveLocalSession(role: LocalSessionRole, redirectTo?: string) {
  if (typeof window === "undefined") return;
  try {
    const payload: LocalSessionInfo = {
      role,
      redirectTo: normalizeRoleRoute(role, redirectTo),
      loggedInAt: new Date().toISOString(),
    };
    window.localStorage.setItem(SIKAWAL_LOCAL_SESSION_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearLocalSession() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(SIKAWAL_LOCAL_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function saveFamilyPinHint(familyCode?: string | null, pin?: string | null) {
  if (typeof window === "undefined" || !familyCode) return;
  const normalizedCode = familyCode.trim().toUpperCase();
  if (!normalizedCode) return;

  try {
    const raw = window.localStorage.getItem(FAMILY_PIN_HINTS_KEY);
    const map: Record<string, string> = raw ? JSON.parse(raw) : {};
    const cleanPin = (pin || "").trim();
    if (cleanPin) {
      map[normalizedCode] = cleanPin;
    } else {
      delete map[normalizedCode];
    }
    window.localStorage.setItem(FAMILY_PIN_HINTS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export function getFamilyPinHint(familyCode?: string | null): string {
  if (typeof window === "undefined" || !familyCode) return "";
  const normalizedCode = familyCode.trim().toUpperCase();
  if (!normalizedCode) return "";

  try {
    const raw = window.localStorage.getItem(FAMILY_PIN_HINTS_KEY);
    if (!raw) return "";
    const map = JSON.parse(raw) as Record<string, unknown>;
    const val = map[normalizedCode];
    return typeof val === "string" ? val : "";
  } catch {
    return "";
  }
}

export function clearFamilyPinHint(familyCode?: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (!familyCode) {
      window.localStorage.removeItem(FAMILY_PIN_HINTS_KEY);
      return;
    }
    const normalizedCode = familyCode.trim().toUpperCase();
    const raw = window.localStorage.getItem(FAMILY_PIN_HINTS_KEY);
    if (!raw) return;
    const map = JSON.parse(raw) as Record<string, unknown>;
    delete map[normalizedCode];
    window.localStorage.setItem(FAMILY_PIN_HINTS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export function readLocalSession(): LocalSessionInfo | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(SIKAWAL_LOCAL_SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalSessionInfo>;
      if (parsed.role === "WARGA" || parsed.role === "RT" || parsed.role === "BPBD") {
        return {
          role: parsed.role,
          redirectTo: normalizeRoleRoute(parsed.role, parsed.redirectTo),
          loggedInAt:
            typeof parsed.loggedInAt === "string"
              ? parsed.loggedInAt
              : new Date().toISOString(),
        };
      }
    }
  } catch {
    // Ignore malformed local session
  }

  // Fallback: cek cache offline warga jika user sudah pernah masuk sebelumnya
  try {
    const rawWarga = window.localStorage.getItem(WARGA_OFFLINE_CACHE_KEY);
    if (rawWarga) {
      const parsedWarga = JSON.parse(rawWarga) as {
        household?: { familyCode?: string };
        updatedAt?: string;
      };
      if (parsedWarga?.household?.familyCode) {
        return {
          role: "WARGA",
          redirectTo: "/warga",
          loggedInAt:
            typeof parsedWarga.updatedAt === "string"
              ? parsedWarga.updatedAt
              : new Date().toISOString(),
        };
      }
    }
  } catch {
    // Ignore malformed warga offline cache
  }

  return null;
}
