// app/api/notes/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { householdRepository } from "@/lib/prisma";
import {
  DEVICE_COOKIE_NAME,
  DeviceSessionPayload,
  verifyToken,
} from "@/lib/auth-security";

const UpdateNoteSchema = z.object({
  noteId: z.string().min(1, "ID Catatan wajib diisi"),
  userNote: z.string().optional(),
  isResolved: z.boolean().optional(),
  scoreAfter: z.number().optional(),
});

/**
 * GET /api/notes?familyCode=KWL-8X9P2&householdId=...
 * Memeriksa keabsahan sessionVersion jika diakses dari perangkat sekunder,
 * dan menyembunyikan pinHash dari response JSON.
 */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const familyCode = searchParams.get("familyCode") || undefined;
    const householdId = searchParams.get("householdId") || undefined;
    const rtCode = searchParams.get("rtCode") || undefined;
    const vulnerabilityType =
      searchParams.get("vulnerabilityType") || undefined;

    const household = await householdRepository.findOrCreateHousehold({
      familyCode,
      householdId,
      rtCode,
      vulnerabilityType,
    });

    // Cek apakah sesi perangkat sekunder telah dicabut (sessionVersion meningkat)
    const cookieStore = await cookies();
    const deviceCookie = cookieStore.get(DEVICE_COOKIE_NAME)?.value;
    const tokenPayload = verifyToken<DeviceSessionPayload>(deviceCookie);

    if (
      tokenPayload &&
      tokenPayload.householdId === household.id &&
      !tokenPayload.isPrimary &&
      tokenPayload.sessionVersion < household.sessionVersion
    ) {
      cookieStore.delete(DEVICE_COOKIE_NAME);
      return NextResponse.json(
        {
          error:
            "Sesi perangkat ini telah diakhiri oleh pemilik rumah utama. Silakan masukkan kembali Kode Rumah dan PIN.",
          revoked: true,
        },
        { status: 401 }
      );
    }

    const sanitizedHousehold = {
      ...household,
      pinHash: undefined,
      hasPin: Boolean(household.pinHash),
    };

    return NextResponse.json({
      household: sanitizedHousehold,
      notes: household.notes,
      latestAdvisory:
        household.advisories[0] || household.notes[0]?.advisory || null,
    });
  } catch (err: unknown) {
    console.error("[Notes API GET] Error:", err);
    return NextResponse.json(
      {
        error: "Gagal memuat catatan rumah",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const rawBody = await req.json();
    const parsed = UpdateNoteSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data pembaruan catatan tidak valid",
          validation_errors: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const updated = await householdRepository.updateCaptureNote({
      noteId: parsed.data.noteId,
      userNote: parsed.data.userNote,
      isResolved: parsed.data.isResolved,
      scoreAfter: parsed.data.scoreAfter,
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Catatan hasil foto tidak ditemukan" },
        { status: 404 }
      );
    }

    // Cek pencabutan perangkat sekunder
    const cookieStore = await cookies();
    const deviceCookie = cookieStore.get(DEVICE_COOKIE_NAME)?.value;
    const tokenPayload = verifyToken<DeviceSessionPayload>(deviceCookie);

    if (
      tokenPayload &&
      tokenPayload.householdId === updated.household.id &&
      !tokenPayload.isPrimary &&
      tokenPayload.sessionVersion < updated.household.sessionVersion
    ) {
      cookieStore.delete(DEVICE_COOKIE_NAME);
      return NextResponse.json(
        {
          error:
            "Sesi perangkat ini telah diakhiri oleh pemilik rumah utama.",
          revoked: true,
        },
        { status: 401 }
      );
    }

    return NextResponse.json({
      note: updated.note,
      household: {
        ...updated.household,
        pinHash: undefined,
        hasPin: Boolean(updated.household.pinHash),
      },
    });
  } catch (err: unknown) {
    console.error("[Notes API PATCH] Error:", err);
    return NextResponse.json(
      {
        error: "Gagal menyimpan perubahan catatan",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}
