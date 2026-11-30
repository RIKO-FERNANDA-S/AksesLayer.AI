// app/api/household/set-pin/route.ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { householdRepository } from "@/lib/prisma";
import { hashSecret } from "@/lib/auth-security";

const SetPinSchema = z.object({
  householdId: z.string().min(1, "ID Rumah wajib ada"),
  pin: z
    .string()
    .regex(/^\d{4}$/, "PIN Keluarga wajib terdiri dari tepat 4 angka (0-9)."),
});

/**
 * Layer 2a — Mengatur PIN 4 Angka untuk melindungi Kode Rumah saat dibuka di perangkat lain.
 */
export async function POST(req: Request) {
  try {
    const rawBody = await req.json();
    const parsed = SetPinSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "PIN wajib berupa 4 angka (contoh: 1234).",
        },
        { status: 400 }
      );
    }

    const pinHash = hashSecret(parsed.data.pin);
    const updated = await householdRepository.setHouseholdPin(
      parsed.data.householdId,
      pinHash
    );

    if (!updated) {
      return NextResponse.json(
        { error: "Data rumah tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      hasPin: true,
      message:
        "PIN 4 angka berhasil disimpan. Catatan rumah kini terlindungi saat dibuka di perangkat lain.",
    });
  } catch (err: unknown) {
    console.error("[Household Set-PIN API] Error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan PIN Keluarga." },
      { status: 500 }
    );
  }
}
