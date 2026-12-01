// app/api/rt/households/[id]/location/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { householdRepository } from "@/lib/prisma";
import {
  STAFF_COOKIE_NAME,
  StaffSessionPayload,
  verifyToken,
} from "@/lib/auth-security";

const UpdateLocationSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  streetAddress: z.string().optional(),
});

/**
 * PATCH /api/rt/households/[id]/location
 * Memungkinkan Pengurus RT menggeser pin lokasi rumah warga pada peta interaktif
 * untuk presisi gang/nomor rumah saat evakuasi, dengan menjaga batas privasi ketat.
 */
export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const cookieStore = await cookies();
  const token = cookieStore.get(STAFF_COOKIE_NAME)?.value;
  const session = verifyToken<StaffSessionPayload>(token);

  if (!session || session.role !== "RT") {
    return NextResponse.json(
      { error: "Otorisasi ditolak. Hanya Pengurus RT yang dapat memperbarui titik peta." },
      { status: 403 }
    );
  }

  try {
    const { id } = await context.params;
    const rawBody = await req.json();
    const parsed = UpdateLocationSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Koordinat peta tidak valid." },
        { status: 400 }
      );
    }

    const updated = await householdRepository.updateHouseholdLocation({
      householdId: id,
      latitude: parsed.data.latitude,
      longitude: parsed.data.longitude,
      streetAddress: parsed.data.streetAddress,
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Unit rumah warga tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      household: updated,
    });
  } catch (err: unknown) {
    console.error("[RT Update Location API] Error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan pembaruan titik koordinat rumah." },
      { status: 500 }
    );
  }
}
