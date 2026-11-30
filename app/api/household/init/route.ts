// app/api/household/init/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { householdRepository } from "@/lib/prisma";
import {
  DEVICE_COOKIE_NAME,
  DeviceSessionPayload,
  signToken,
  verifyToken,
} from "@/lib/auth-security";

/**
 * Layer 1 — Primary Device Auto-Session
 * Lansia/keluarga di HP utama langsung mendapatkan Kode Rumah (KWL-XXXXX)
 * tanpa dinding login email/password/OTP.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const cookieStore = await cookies();
    const existingCookie = cookieStore.get(DEVICE_COOKIE_NAME)?.value;
    const existingToken = verifyToken<DeviceSessionPayload>(existingCookie);

    let targetFamilyCode: string | undefined = body.familyCode;
    let targetHouseholdId: string | undefined = body.householdId;

    if (!targetFamilyCode && !targetHouseholdId && existingToken) {
      targetHouseholdId = existingToken.householdId;
      targetFamilyCode = existingToken.familyCode;
    }

    const household = await householdRepository.findOrCreateHousehold({
      familyCode: targetFamilyCode || "KWL-8X9P2",
      householdId: targetHouseholdId,
    });

    // Jika perangkat sekunder memiliki sessionVersion lama yang sudah di-revoke, buat/reset sesi baru
    if (
      existingToken &&
      existingToken.householdId === household.id &&
      !existingToken.isPrimary &&
      existingToken.sessionVersion < household.sessionVersion
    ) {
      cookieStore.delete(DEVICE_COOKIE_NAME);
      return NextResponse.json(
        {
          error:
            "Akses perangkat tambahan ini telah diakhiri oleh pemilik rumah utama.",
          revoked: true,
        },
        { status: 401 }
      );
    }

    const sessionPayload: DeviceSessionPayload = {
      householdId: household.id,
      familyCode: household.familyCode,
      sessionVersion: household.sessionVersion,
      isPrimary: existingToken ? existingToken.isPrimary : true,
    };

    const signedToken = signToken(sessionPayload);

    cookieStore.set(DEVICE_COOKIE_NAME, signedToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 90, // 90 hari
    });

    const sanitizedHousehold = {
      ...household,
      pinHash: undefined,
      hasPin: Boolean(household.pinHash),
    };

    return NextResponse.json({
      household: sanitizedHousehold,
      notes: household.notes,
      latestAdvisory:
        household.advisories?.[0] || household.notes?.[0]?.advisory || null,
      deviceToken: signedToken,
      isPrimary: sessionPayload.isPrimary,
    });
  } catch (err: unknown) {
    console.error("[Household Init API] Error:", err);
    return NextResponse.json(
      {
        error: "Gagal menginisialisasi sesi Kode Rumah",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}
