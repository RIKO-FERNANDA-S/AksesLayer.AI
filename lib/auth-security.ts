// lib/auth-security.ts
import crypto from "crypto";

const SECRET_SALT =
  process.env.KAWAL_AUTH_SECRET || "kawal-ai-inclusive-security-salt-2026";

// Alfabet tanpa karakter ambigu (0, O, 1, I dihapus)
const UNAMBIGUOUS_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

/**
 * Menghasilkan Kode Rumah 8-karakter entropi tinggi (format KWL-XXXXX, misal KWL-8X9P2)
 * tanpa huruf/angka yang membingungkan mata lansia (0, O, 1, I).
 */
export function generateHighEntropyFamilyCode(): string {
  let suffix = "";
  for (let i = 0; i < 5; i++) {
    const randIndex = crypto.randomInt(0, UNAMBIGUOUS_ALPHABET.length);
    suffix += UNAMBIGUOUS_ALPHABET[randIndex];
  }
  return `KWL-${suffix}`;
}

/**
 * Hash PIN 4 digit atau password petugas menggunakan Salted SHA-256.
 */
export function hashSecret(plain: string): string {
  return crypto
    .createHmac("sha256", SECRET_SALT)
    .update(plain.trim())
    .digest("hex");
}

export function verifySecret(plain: string, storedHash: string): boolean {
  const computed = hashSecret(plain);
  try {
    return crypto.timingSafeEqual(
      Buffer.from(computed, "hex"),
      Buffer.from(storedHash, "hex")
    );
  } catch {
    return computed === storedHash;
  }
}

export interface DeviceSessionPayload {
  householdId: string;
  familyCode: string;
  sessionVersion: number;
  isPrimary: boolean;
}

export interface StaffSessionPayload {
  officialId: string;
  role: "RT" | "BPBD";
  areaCode: string;
  name: string;
}

export const DEVICE_COOKIE_NAME = "kawal_device_session";
export const STAFF_COOKIE_NAME = "kawal_staff_session";

export function signToken<T extends object>(payload: T): string {
  const dataB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", SECRET_SALT)
    .update(dataB64)
    .digest("base64url");
  return `${dataB64}.${sig}`;
}

export function verifyToken<T>(token: string | undefined | null): T | null {
  if (!token || !token.includes(".")) return null;
  const [dataB64, sig] = token.split(".");
  if (!dataB64 || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", SECRET_SALT)
    .update(dataB64)
    .digest("base64url");

  if (sig !== expectedSig) return null;

  try {
    return JSON.parse(Buffer.from(dataB64, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function maskFamilyCodeForRT(familyCode: string): string {
  const clean = familyCode.trim().toUpperCase();
  if (clean.length <= 5) return `${clean.slice(0, 3)}-***`;
  return `${clean.slice(0, 5)}***`;
}

// ============================================================================
// LAYER 3: BRUTE-FORCE RATE LIMITER (5 percobaan gagal -> blokir 15 menit)
// ============================================================================
interface RateLimitEntry {
  failedAttempts: number;
  lockedUntil: number | null;
}

const globalRateLimiter = globalThis as unknown as {
  pinAttemptMap?: Map<string, RateLimitEntry>;
};

if (!globalRateLimiter.pinAttemptMap) {
  globalRateLimiter.pinAttemptMap = new Map<string, RateLimitEntry>();
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000; // 15 menit

export function getClientIpFromRequest(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "127.0.0.1";
}

export function checkPinRateLimit(
  clientIp: string,
  familyCode: string
): { allowed: boolean; message?: string; remainingAttempts: number } {
  const key = `${clientIp}::${familyCode.trim().toUpperCase()}`;
  const map = globalRateLimiter.pinAttemptMap!;
  const entry = map.get(key);
  const now = Date.now();

  if (!entry) {
    return { allowed: true, remainingAttempts: MAX_FAILED_ATTEMPTS };
  }

  if (entry.lockedUntil && entry.lockedUntil > now) {
    return {
      allowed: false,
      message: "Terlalu banyak percobaan salah. Coba lagi dalam 15 menit.",
      remainingAttempts: 0,
    };
  }

  if (entry.lockedUntil && entry.lockedUntil <= now) {
    map.delete(key);
    return { allowed: true, remainingAttempts: MAX_FAILED_ATTEMPTS };
  }

  return {
    allowed: true,
    remainingAttempts: Math.max(0, MAX_FAILED_ATTEMPTS - entry.failedAttempts),
  };
}

export function recordFailedPinAttempt(
  clientIp: string,
  familyCode: string
): { blocked: boolean; message: string; remainingAttempts: number } {
  const key = `${clientIp}::${familyCode.trim().toUpperCase()}`;
  const map = globalRateLimiter.pinAttemptMap!;
  const now = Date.now();
  const current = map.get(key) || { failedAttempts: 0, lockedUntil: null };

  const nextFailures = current.failedAttempts + 1;
  if (nextFailures >= MAX_FAILED_ATTEMPTS) {
    map.set(key, {
      failedAttempts: nextFailures,
      lockedUntil: now + LOCK_DURATION_MS,
    });
    return {
      blocked: true,
      message: "Terlalu banyak percobaan salah. Coba lagi dalam 15 menit.",
      remainingAttempts: 0,
    };
  }

  map.set(key, {
    failedAttempts: nextFailures,
    lockedUntil: null,
  });

  const remaining = MAX_FAILED_ATTEMPTS - nextFailures;
  return {
    blocked: false,
    message: `PIN salah. Sisa kesempatan mencoba: ${remaining} kali.`,
    remainingAttempts: remaining,
  };
}

export function resetPinRateLimit(clientIp: string, familyCode: string): void {
  const key = `${clientIp}::${familyCode.trim().toUpperCase()}`;
  globalRateLimiter.pinAttemptMap!.delete(key);
}
