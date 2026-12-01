// app/api/auth/login/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { householdRepository } from "@/lib/prisma";
import {
  DEVICE_COOKIE_NAME,
  STAFF_COOKIE_NAME,
  DeviceSessionPayload,
  StaffSessionPayload,
  checkPinRateLimit,
  recordFailedPinAttempt,
  resetPinRateLimit,
  getClientIpFromRequest,
  signToken,
  verifySecret,
} from "@/lib/auth-security";

/**
 * POST /api/auth/login
 * Endpoint login terpadu untuk 3 Role:
 * - WARGA: Masuk dengan Kode Rumah (KWL-XXXXX) + PIN 4 Angka (dilindungi Rate Limit 5x gagal -> blokir 15 menit)
 * - RT: Masuk dengan ID Wilayah RT (misal RT05-RW02) + Kata Sandi -> /dashboard/rt
 * - BPBD: Masuk dengan ID Instansi BPBD (misal BPBD-SBY) + Kata Sandi -> /dashboard/bpbd
 */
export async function POST(req: Request) {
  try {
    const rawBody = await req.json();
    const role = rawBody?.role || "WARGA";

    if (role === "WARGA") {
      const familyCode = String(rawBody?.familyCode || "")
        .trim()
        .toUpperCase();
      const pin = rawBody?.pin ? String(rawBody.pin).trim() : undefined;

      if (familyCode.length < 4) {
        return NextResponse.json(
          { error: "Masukkan Kode Rumah yang valid (contoh: KWL-8X9P2)." },
          { status: 400 }
        );
      }

      const clientIp = getClientIpFromRequest(req);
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

      const household = await householdRepository.findHouseholdByCode(
        familyCode
      );
      if (!household) {
        return NextResponse.json(
          {
            error: "PIN atau Kode Rumah belum cocok.",
          },
          { status: 404 }
        );
      }

      if (household.pinHash) {
        if (!pin) {
          return NextResponse.json({
            requiresPin: true,
            familyCode: household.familyCode,
            message:
              "Kode Rumah ini dilindungi PIN keluarga. Silakan masukkan PIN Anda.",
          });
        }

        const isValid = verifySecret(pin, household.pinHash);
        if (!isValid) {
          const failStatus = recordFailedPinAttempt(clientIp, familyCode);
          return NextResponse.json(
            {
              error: failStatus.blocked
                ? "Terlalu banyak percobaan gagal. Silakan tunggu 15 menit lalu coba lagi."
                : "PIN atau Kode Rumah belum cocok.",
              locked: failStatus.blocked,
              remainingAttempts: failStatus.remainingAttempts,
            },
            { status: failStatus.blocked ? 429 : 401 }
          );
        }

        resetPinRateLimit(clientIp, familyCode);
      }

      const sessionPayload: DeviceSessionPayload = {
        householdId: household.id,
        familyCode: household.familyCode,
        sessionVersion: household.sessionVersion,
        isPrimary: true,
      };

      const signedToken = signToken(sessionPayload);
      const cookieStore = await cookies();
      cookieStore.set(DEVICE_COOKIE_NAME, signedToken, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 60,
      });

      return NextResponse.json({
        success: true,
        role: "WARGA",
        household: {
          ...household,
          pinHash: undefined,
          hasPin: Boolean(household.pinHash),
        },
        notes: household.notes,
        latestAdvisory:
          household.advisories?.[0] || household.notes?.[0]?.advisory || null,
        deviceToken: signedToken,
        redirectTo: "/warga",
      });
    }

    // Login untuk Role RT atau BPBD
    const officialId = String(rawBody?.officialId || "")
      .trim()
      .toUpperCase();
    const password = String(rawBody?.password || "");

    if (!officialId || !password) {
      return NextResponse.json(
        { error: "ID Wilayah / Instansi dan Kata Sandi Petugas wajib diisi." },
        { status: 400 }
      );
    }

    const account = await householdRepository.findOfficialById(officialId);
    if (!account || !verifySecret(password, account.passwordHash)) {
      return NextResponse.json(
        {
          error:
            "ID Instansi atau Kata Sandi Petugas tidak sesuai. Gunakan tombol Isi Akun Demo di bawah formulir untuk pengujian.",
        },
        { status: 401 }
      );
    }

    if (role && (role === "RT" || role === "BPBD") && account.role !== role) {
      return NextResponse.json(
        {
          error: `Akun "${officialId}" terdaftar sebagai peran ${account.role}. Silakan pilih tab ${account.role}.`,
        },
        { status: 403 }
      );
    }

    const sessionPayload: StaffSessionPayload = {
      officialId: account.officialId,
      role: account.role,
      areaCode: account.areaCode,
      name: account.name,
    };

    const signedSession = signToken(sessionPayload);
    const cookieStore = await cookies();
    cookieStore.set(STAFF_COOKIE_NAME, signedSession, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
    });

    return NextResponse.json({
      success: true,
      role: account.role,
      account: sessionPayload,
      redirectTo:
        account.role === "RT" ? "/dashboard/rt" : "/dashboard/bpbd",
    });
  } catch (err: unknown) {
    console.error("[Auth Login API] Error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses masuk akun." },
      { status: 500 }
    );
  }
}
