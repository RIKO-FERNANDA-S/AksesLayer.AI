// app/api/household/verify-pin/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { householdRepository } from "@/lib/prisma";
import {
  checkPinRateLimit,
  recordFailedPinAttempt,
  resetPinRateLimit,
  getClientIpFromRequest,
  verifySecret,
  signToken,
  DEVICE_COOKIE_NAME,
  DeviceSessionPayload,
} from "@/lib/auth-security";

const VerifyPinSchema = z.object({
  familyCode: z.string().min(4, "Kode Rumah wajib diisi"),
  pin: z.string().optional(),
});

/**
 * Layer 2b & Layer 3 — Verifikasi Kode Rumah + PIN 4 Angka di Perangkat Kedua
 * Dilengkapi Rate Limiting Brute-Force: 5 kali salah berturut-turut -> blokir 15 menit.
 */
export async function POST(req: Request) {
  try {
    const rawBody = await req.json();
    const parsed = VerifyPinSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Masukkan Kode Rumah yang valid (contoh: KWL-8X9P2)." },
        { status: 400 }
      );
    }

    const familyCode = parsed.data.familyCode.trim().toUpperCase();
    const clientIp = getClientIpFromRequest(req);

    // Layer 3: Cek Rate Limit (5 percobaan gagal -> blokir 15 menit)
    const rateCheck = checkPinRateLimit(clientIp, familyCode);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          error:
            rateCheck.message ||
            "Terlalu banyak percobaan salah. Coba lagi dalam 15 menit.",
          locked: true,
        },
        { status: 429 }
      );
    }

    const household = await householdRepository.findHouseholdByCode(familyCode);
    if (!household) {
      return NextResponse.json(
        {
          error: `Kode Rumah "${familyCode}" tidak ditemukan. Periksa kembali huruf dan angkanya.`,
        },
        { status: 404 }
      );
    }

    // Jika rumah ini memiliki PIN 4 angka yang aktif
    if (household.pinHash) {
      if (!parsed.data.pin) {
        return NextResponse.json({
          requiresPin: true,
          familyCode: household.familyCode,
          message:
            "Kode Rumah ini dilindungi PIN 4 angka keluarga. Silakan masukkan PIN untuk membuka catatan.",
        });
      }

      const isValidPin = verifySecret(parsed.data.pin, household.pinHash);
      if (!isValidPin) {
        const failStatus = recordFailedPinAttempt(clientIp, familyCode);
        return NextResponse.json(
          {
            error: failStatus.message,
            locked: failStatus.blocked,
            remainingAttempts: failStatus.remainingAttempts,
          },
          { status: failStatus.blocked ? 429 : 401 }
        );
      }

      resetPinRateLimit(clientIp, familyCode);
    }

    // Buat sesi perangkat sekunder (isPrimary: false)
    const sessionPayload: DeviceSessionPayload = {
      householdId: household.id,
      familyCode: household.familyCode,
      sessionVersion: household.sessionVersion,
      isPrimary: false,
    };

    const signedToken = signToken(sessionPayload);
    const cookieStore = await cookies();
    cookieStore.set(DEVICE_COOKIE_NAME, signedToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    const sanitizedHousehold = {
      ...household,
      pinHash: undefined,
      hasPin: Boolean(household.pinHash),
    };

    return NextResponse.json({
      requiresPin: false,
      household: sanitizedHousehold,
      notes: household.notes,
      latestAdvisory:
        household.advisories?.[0] || household.notes?.[0]?.advisory || null,
      deviceToken: signedToken,
      isPrimary: false,
    });
  } catch (err: unknown) {
    console.error("[Household Verify-PIN API] Error:", err);
    return NextResponse.json(
      { error: "Gagal memverifikasi Kode Rumah." },
      { status: 500 }
    );
  }
}
