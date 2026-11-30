// app/api/household/revoke-devices/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { householdRepository } from "@/lib/prisma";
import {
  DEVICE_COOKIE_NAME,
  DeviceSessionPayload,
  signToken,
} from "@/lib/auth-security";

const RevokeSchema = z.object({
  householdId: z.string().min(1, "ID Rumah wajib diisi"),
});

/**
 * Layer 4 — Remote Device Revocation ("Keluarkan Semua Perangkat Lain")
 * Menaikkan Household.sessionVersion di DB dan menerbitkan token baru hanya untuk perangkat utama saat ini.
 */
export async function POST(req: Request) {
  try {
    const rawBody = await req.json();
    const parsed = RevokeSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Permintaan pencabutan perangkat tidak valid." },
        { status: 400 }
      );
    }

    const updatedHousehold = await householdRepository.revokeOtherDevices(
      parsed.data.householdId
    );

    if (!updatedHousehold) {
      return NextResponse.json(
        { error: "Data rumah tidak ditemukan." },
        { status: 404 }
      );
    }

    // Terbitkan ulang token baru khusus untuk perangkat utama ini
    const newSessionPayload: DeviceSessionPayload = {
      householdId: updatedHousehold.id,
      familyCode: updatedHousehold.familyCode,
      sessionVersion: updatedHousehold.sessionVersion,
      isPrimary: true,
    };

    const freshToken = signToken(newSessionPayload);
    const cookieStore = await cookies();
    cookieStore.set(DEVICE_COOKIE_NAME, freshToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 90,
    });

    return NextResponse.json({
      success: true,
      sessionVersion: updatedHousehold.sessionVersion,
      deviceToken: freshToken,
      message:
        "Semua perangkat lain telah dikeluarkan. Hanya perangkat ini yang kini memiliki akses aktif.",
    });
  } catch (err: unknown) {
    console.error("[Household Revoke-Devices API] Error:", err);
    return NextResponse.json(
      { error: "Gagal mengeluarkan perangkat lain." },
      { status: 500 }
    );
  }
}
