// lib/local-session.ts

export type LocalSessionRole = "WARGA" | "RT" | "BPBD";

export interface LocalSessionInfo {
  role: LocalSessionRole;
  redirectTo: string;
  loggedInAt: string;
}

export const SIKAWAL_LOCAL_SESSION_KEY = "sikawal_local_session_v1";
export const WARGA_OFFLINE_CACHE_KEY = "kawal_ai_household_offline_cache_v2";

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
