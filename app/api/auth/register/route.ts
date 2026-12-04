// app/api/auth/register/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import {
  householdRepository,
  derivePublicLogisticsLabel,
} from "@/lib/prisma";
import { resolveHouseholdCoordinates } from "@/lib/geocoding";
import {
  DEVICE_COOKIE_NAME,
  STAFF_COOKIE_NAME,
  DeviceSessionPayload,
  StaffSessionPayload,
  generateHighEntropyFamilyCode,
  hashSecret,
  signToken,
} from "@/lib/auth-security";

const RegisterWargaSchema = z.object({
  role: z.literal("WARGA"),
  familyName: z.string().trim().max(80).optional(),
  phoneNumber: z.string().trim().max(24).optional(),
  rtCode: z.string().min(2, "Kode RT/RW wajib diisi").default("RT05-RW02"),
  kelurahanCode: z.string().default("KEL-KETINTANG"),
  streetAddress: z
    .string()
    .min(4, "Alamat jalan / gang rumah wajib diisi")
    .default("Jl. Ketintang Baru"),
  latitude: z.number().optional().nullable(),
  longitude: z.number().optional().nullable(),
  vulnerabilityType: z
    .enum([
      "LANSIA",
      "KURSI_RODA",
      "TUNANETRA",
      "TUNARUNGU",
      "LANSIA_MANDIRI",
      "GANGGUAN_PENGLIHATAN",
      "BEDRIDDEN",
    ])
    .default("LANSIA"),
  companionCount: z.number().int().min(0).max(10).default(1),
  pin: z
    .string()
    .optional()
    .refine(
      (val) => !val || /^[A-Za-z0-9!@#$%^&*._-]{4,16}$/.test(val),
      "PIN / Kata Sandi Keluarga wajib 4 sampai 16 karakter tanpa spasi jika diisi."
    ),
});

const RegisterStaffSchema = z.object({
  role: z.enum(["RT", "BPBD"]),
  officialId: z
    .string()
    .min(3, "ID Wilayah / Instansi minimal 3 karakter")
    .max(32),
  name: z.string().min(3, "Nama Petugas wajib diisi"),
  areaCode: z.string().min(2, "Kode Cakupan Wilayah wajib diisi"),
  kelurahanCode: z.string().default("KEL-KETINTANG"),
  verificationCode: z
    .string()
    .trim()
    .min(4, "Kode Verifikasi Instansi minimal 4 karakter")
    .optional(),
  password: z
    .string()
    .min(6, "Kata Sandi Petugas minimal 6 karakter demi keamanan"),
});

export async function POST(req: Request) {
  try {
    const rawBody = await req.json();
    const role = rawBody?.role;

    if (role === "WARGA") {
      const parsed = RegisterWargaSchema.safeParse({
        ...rawBody,
        companionCount: Number(rawBody?.companionCount ?? 1),
      });

      if (!parsed.success) {
        return NextResponse.json(
          {
            error:
              parsed.error.issues[0]?.message ||
              "Data pendaftaran rumah keluarga belum lengkap.",
          },
          { status: 400 }
        );
      }

      const newFamilyCode = generateHighEntropyFamilyCode();
      const publicLogisticsLabel = derivePublicLogisticsLabel({
        vulnerabilityType: parsed.data.vulnerabilityType,
        companionCount: parsed.data.companionCount,
      });

      const resolvedCoords = await resolveHouseholdCoordinates({
        streetAddress: parsed.data.streetAddress,
        seedKey: newFamilyCode,
        explicitLat: parsed.data.latitude,
        explicitLng: parsed.data.longitude,
      });

      let household = await householdRepository.findOrCreateHousehold({
        familyCode: newFamilyCode,
        familyName: parsed.data.familyName?.trim() || null,
        rtCode: parsed.data.rtCode.trim().toUpperCase(),
        kelurahanCode: parsed.data.kelurahanCode.trim().toUpperCase(),
        streetAddress: parsed.data.streetAddress.trim(),
        latitude: resolvedCoords.latitude,
        longitude: resolvedCoords.longitude,
        vulnerabilityType: parsed.data.vulnerabilityType,
        companionCount: parsed.data.companionCount,
        latestScore:
          parsed.data.vulnerabilityType === "KURSI_RODA" ||
          parsed.data.vulnerabilityType === "TUNANETRA" ||
          parsed.data.vulnerabilityType === "BEDRIDDEN" ||
          parsed.data.vulnerabilityType === "GANGGUAN_PENGLIHATAN"
            ? 72
            : 48,
        publicLogisticsLabel,
      });

      if (parsed.data.pin) {
        const pinHash = hashSecret(parsed.data.pin);
        const updatedWithPin = await householdRepository.setHouseholdPin(
          household.id,
          pinHash
        );
        if (updatedWithPin) {
          household = updatedWithPin;
        }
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
        maxAge: 60 * 60 * 24 * 90,
      });

      return NextResponse.json({
        success: true,
        role: "WARGA",
        coordinateSource: resolvedCoords.source,
        household: {
          ...household,
          pinHash: undefined,
          hasPin: Boolean(parsed.data.pin || household.pinHash),
        },
        deviceToken: signedToken,
        redirectTo: "/sandbox",
      });
    }

    if (role === "RT" || role === "BPBD") {
      const parsed = RegisterStaffSchema.safeParse(rawBody);
      if (!parsed.success) {
        return NextResponse.json(
          {
            error:
              parsed.error.issues[0]?.message ||
              "Data pendaftaran petugas RT/BPBD belum lengkap.",
          },
          { status: 400 }
        );
      }

      const officialId = parsed.data.officialId.trim().toUpperCase();
      const existing = await householdRepository.findOfficialById(officialId);
      if (existing) {
        return NextResponse.json(
          {
            error: `ID Instansi "${officialId}" sudah terdaftar. Silakan masuk melalui halaman Login.`,
          },
          { status: 409 }
        );
      }

      const createdAccount = await householdRepository.createOfficialAccount({
        officialId,
        name: parsed.data.name.trim(),
        role: parsed.data.role,
        areaCode: parsed.data.areaCode.trim().toUpperCase(),
        kelurahanCode: parsed.data.kelurahanCode.trim().toUpperCase(),
        passwordHash: hashSecret(parsed.data.password),
      });

      const sessionPayload: StaffSessionPayload = {
        officialId: createdAccount.officialId,
        role: createdAccount.role,
        areaCode: createdAccount.areaCode,
        name: createdAccount.name,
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
        role: createdAccount.role,
        account: sessionPayload,
        redirectTo:
          createdAccount.role === "RT" ? "/dashboard/rt" : "/dashboard/bpbd",
      });
    }

    return NextResponse.json(
      { error: "Pilih peran pendaftaran yang valid (WARGA, RT, atau BPBD)." },
      { status: 400 }
    );
  } catch (err: unknown) {
    console.error("[Auth Register API] Error:", err);
    return NextResponse.json(
      {
        error: "Terjadi kesalahan pada server pendaftaran.",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}
