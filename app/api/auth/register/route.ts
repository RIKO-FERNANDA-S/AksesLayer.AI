// app/api/auth/register/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import {
  householdRepository,
  derivePublicLogisticsLabel,
} from "@/lib/prisma";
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
  rtCode: z.string().min(2, "Kode RT/RW wajib diisi").default("RT05-RW02"),
  vulnerabilityType: z
    .enum([
      "KURSI_RODA",
      "GANGGUAN_PENGLIHATAN",
      "BEDRIDDEN",
      "LANSIA_MANDIRI",
    ])
    .default("KURSI_RODA"),
  companionCount: z.number().int().min(0).max(10).default(1),
  pin: z
    .string()
    .optional()
    .refine(
      (val) => !val || /^\d{4}$/.test(val),
      "PIN Keluarga wajib berupa 4 angka (0-9) jika diisi."
    ),
});

const RegisterStaffSchema = z.object({
  role: z.enum(["RT", "BPBD"]),
  officialId: z
    .string()
    .min(3, "ID Wilayah / Instansi minimal 3 karakter")
    .max(32),
  name: z.string().min(3, "Nama Pengurus / Instansi wajib diisi"),
  areaCode: z.string().min(2, "Kode Cakupan Wilayah wajib diisi"),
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

      let household = await householdRepository.findOrCreateHousehold({
        familyCode: newFamilyCode,
        rtCode: parsed.data.rtCode.trim().toUpperCase(),
        vulnerabilityType: parsed.data.vulnerabilityType,
        companionCount: parsed.data.companionCount,
        latestScore:
          parsed.data.vulnerabilityType === "KURSI_RODA" ||
          parsed.data.vulnerabilityType === "BEDRIDDEN"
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
