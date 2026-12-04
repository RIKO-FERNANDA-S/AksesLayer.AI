// app/api/household/settings/route.ts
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
  DeviceSessionPayload,
  hashSecret,
  signToken,
  verifySecret,
  verifyToken,
} from "@/lib/auth-security";

const UpdateProfileSchema = z.object({
  action: z.literal("profile"),
  familyName: z
    .string()
    .trim()
    .max(80, "Nama keluarga maksimal 80 karakter.")
    .optional(),
  rtCode: z
    .string()
    .trim()
    .min(2, "Kode RT/RW wajib diisi.")
    .max(24, "Kode RT/RW maksimal 24 karakter."),
  kelurahanCode: z
    .string()
    .trim()
    .min(2, "Kelurahan wajib dipilih.")
    .max(40),
  streetAddress: z
    .string()
    .trim()
    .min(4, "Alamat jalan / gang rumah minimal 4 karakter.")
    .max(180, "Alamat maksimal 180 karakter."),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  vulnerabilityType: z.enum([
    "LANSIA",
    "KURSI_RODA",
    "TUNANETRA",
    "TUNARUNGU",
    "LANSIA_MANDIRI",
    "GANGGUAN_PENGLIHATAN",
    "BEDRIDDEN",
  ]),
  companionCount: z.number().int().min(0).max(10),
});

const UpdatePasswordSchema = z
  .object({
    action: z.literal("password"),
    currentPassword: z.string().optional(),
    newPassword: z
      .string()
      .trim()
      .min(4, "Kata sandi / PIN baru minimal 4 karakter.")
      .max(16, "Kata sandi / PIN baru maksimal 16 karakter.")
      .regex(
        /^[^\s]+$/,
        "Kata sandi / PIN tidak boleh mengandung spasi."
      ),
    confirmPassword: z.string().trim(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Konfirmasi kata sandi / PIN baru belum sama.",
    path: ["confirmPassword"],
  });

async function getAuthenticatedHousehold() {
  const cookieStore = await cookies();
  const token = cookieStore.get(DEVICE_COOKIE_NAME)?.value;
  const session = verifyToken<DeviceSessionPayload>(token);

  if (!session?.householdId) {
    return {
      error: NextResponse.json(
        { error: "Sesi keluarga tidak ditemukan. Silakan masuk kembali." },
        { status: 401 }
      ),
    };
  }

  let household = await householdRepository.findHouseholdById(
    session.householdId
  );
  if (!household && session.familyCode) {
    household = await householdRepository.findHouseholdByCode(session.familyCode);
    if (!household) {
      household = await householdRepository.findOrCreateHousehold({
        householdId: session.householdId,
        familyCode: session.familyCode,
      });
    }
  }
  if (!household) {
    return {
      error: NextResponse.json(
        { error: "Data keluarga tidak ditemukan." },
        { status: 404 }
      ),
    };
  }

  if (household.id !== session.householdId) {
    const refreshedToken = signToken<DeviceSessionPayload>({
      householdId: household.id,
      familyCode: household.familyCode,
      sessionVersion: household.sessionVersion,
      isPrimary: session.isPrimary,
    });
    cookieStore.set(DEVICE_COOKIE_NAME, refreshedToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 90,
    });
  }

  if (!session.isPrimary && session.sessionVersion < household.sessionVersion) {
    cookieStore.delete(DEVICE_COOKIE_NAME);
    return {
      error: NextResponse.json(
        {
          error:
            "Akses perangkat ini telah dikeluarkan oleh pemilik rumah utama. Silakan masuk ulang.",
          revoked: true,
        },
        { status: 401 }
      ),
    };
  }

  return { household };
}

export async function GET() {
  try {
    const auth = await getAuthenticatedHousehold();
    if ("error" in auth) return auth.error;

    const { household } = auth;
    return NextResponse.json({
      success: true,
      household: {
        id: household.id,
        familyCode: household.familyCode,
        familyName: household.familyName || "",
        rtCode: household.rtCode,
        kelurahanCode: household.kelurahanCode,
        streetAddress: household.streetAddress,
        latitude: household.latitude,
        longitude: household.longitude,
        vulnerabilityType: household.vulnerabilityType,
        companionCount: household.companionCount,
        latestScore: household.latestScore,
        publicLogisticsLabel: household.publicLogisticsLabel,
        hasPin: Boolean(household.pinHash),
      },
    });
  } catch (err: unknown) {
    console.error("[Household Settings GET] Error:", err);
    return NextResponse.json(
      { error: "Gagal memuat pengaturan keluarga." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const auth = await getAuthenticatedHousehold();
    if ("error" in auth) return auth.error;
    const { household } = auth;

    const rawBody = await req.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      return NextResponse.json(
        { error: "Permintaan pengaturan tidak valid." },
        { status: 400 }
      );
    }

    if (rawBody.action === "password") {
      const parsed = UpdatePasswordSchema.safeParse(rawBody);
      if (!parsed.success) {
        return NextResponse.json(
          {
            error:
              parsed.error.issues[0]?.message ||
              "Periksa kembali kata sandi / PIN baru Anda.",
          },
          { status: 400 }
        );
      }

      if (household.pinHash) {
        const currentInput = (parsed.data.currentPassword || "").trim();
        if (!currentInput) {
          return NextResponse.json(
            {
              error:
                "Masukkan kata sandi / PIN saat ini terlebih dahulu demi keamanan.",
              requiresCurrentPassword: true,
            },
            { status: 400 }
          );
        }

        const matches = verifySecret(currentInput, household.pinHash);
        if (!matches) {
          return NextResponse.json(
            {
              error: "Kata sandi / PIN saat ini belum cocok.",
              requiresCurrentPassword: true,
            },
            { status: 401 }
          );
        }
      }

      const nextHash = hashSecret(parsed.data.newPassword);
      const updated = await householdRepository.setHouseholdPin(
        household.id,
        nextHash
      );
      if (!updated) {
        return NextResponse.json(
          { error: "Gagal menyimpan kata sandi / PIN keluarga." },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: true,
        hasPin: true,
        message: household.pinHash
          ? "Kata sandi / PIN keluarga berhasil diubah."
          : "Kata sandi / PIN keluarga berhasil dibuat dan aktif.",
      });
    }

    if (rawBody.action === "remove-password") {
      if (!household.pinHash) {
        return NextResponse.json({
          success: true,
          hasPin: false,
          message: "Akun keluarga ini memang tidak memakai kata sandi / PIN.",
        });
      }

      const currentInput = String(rawBody.currentPassword || "").trim();
      if (!currentInput) {
        return NextResponse.json(
          {
            error:
              "Masukkan kata sandi / PIN saat ini untuk menonaktifkan kunci.",
          },
          { status: 400 }
        );
      }

      if (!verifySecret(currentInput, household.pinHash)) {
        return NextResponse.json(
          { error: "Kata sandi / PIN saat ini belum cocok." },
          { status: 401 }
        );
      }

      const updated = await householdRepository.setHouseholdPin(
        household.id,
        null
      );
      if (!updated) {
        return NextResponse.json(
          { error: "Gagal menonaktifkan kata sandi / PIN keluarga." },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: true,
        hasPin: false,
        message:
          "Kata sandi / PIN telah dinonaktifkan. Keluarga dapat masuk hanya dengan Kode Rumah.",
      });
    }

    if (rawBody.action === "profile") {
      const parsed = UpdateProfileSchema.safeParse({
        ...rawBody,
        companionCount: Number(rawBody.companionCount ?? household.companionCount),
      });

      if (!parsed.success) {
        return NextResponse.json(
          {
            error:
              parsed.error.issues[0]?.message ||
              "Data profil keluarga belum lengkap.",
          },
          { status: 400 }
        );
      }

      const nextFamilyName = parsed.data.familyName?.trim()
        ? parsed.data.familyName.trim()
        : null;
      const nextRtCode = parsed.data.rtCode.trim().toUpperCase();
      const nextKelurahan = parsed.data.kelurahanCode.trim().toUpperCase();
      const nextAddress = parsed.data.streetAddress.trim();

      let nextLat = household.latitude;
      let nextLng = household.longitude;

      if (
        typeof parsed.data.latitude === "number" &&
        typeof parsed.data.longitude === "number"
      ) {
        nextLat = Number(parsed.data.latitude.toFixed(6));
        nextLng = Number(parsed.data.longitude.toFixed(6));
      } else if (nextAddress !== household.streetAddress) {
        const coords = await resolveHouseholdCoordinates({
          streetAddress: nextAddress,
          seedKey: household.familyCode,
        });
        nextLat = coords.latitude;
        nextLng = coords.longitude;
      }

      const nextLogisticsLabel = derivePublicLogisticsLabel({
        vulnerabilityType: parsed.data.vulnerabilityType,
        companionCount: parsed.data.companionCount,
      });

      const updated = await householdRepository.updateHouseholdProfile({
        householdId: household.id,
        familyName: nextFamilyName,
        rtCode: nextRtCode,
        kelurahanCode: nextKelurahan,
        streetAddress: nextAddress,
        latitude: nextLat,
        longitude: nextLng,
        vulnerabilityType: parsed.data.vulnerabilityType,
        companionCount: parsed.data.companionCount,
        publicLogisticsLabel: nextLogisticsLabel,
      });

      if (!updated) {
        return NextResponse.json(
          { error: "Gagal memperbarui data keluarga." },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: true,
        message: "Data keluarga berhasil disimpan.",
        household: {
          id: updated.id,
          familyCode: updated.familyCode,
          familyName: updated.familyName || "",
          rtCode: updated.rtCode,
          kelurahanCode: updated.kelurahanCode,
          streetAddress: updated.streetAddress,
          latitude: updated.latitude,
          longitude: updated.longitude,
          vulnerabilityType: updated.vulnerabilityType,
          companionCount: updated.companionCount,
          latestScore: updated.latestScore,
          publicLogisticsLabel: updated.publicLogisticsLabel,
          hasPin: Boolean(updated.pinHash),
        },
      });
    }

    return NextResponse.json(
      { error: "Jenis pembaruan pengaturan tidak dikenali." },
      { status: 400 }
    );
  } catch (err: unknown) {
    console.error("[Household Settings PATCH] Error:", err);
    return NextResponse.json(
      { error: "Terjadi kendala saat menyimpan pengaturan keluarga." },
      { status: 500 }
    );
  }
}
