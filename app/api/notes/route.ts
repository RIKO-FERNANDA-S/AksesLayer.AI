// app/api/notes/route.ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { householdRepository } from "@/lib/prisma";

const UpdateNoteSchema = z.object({
  noteId: z.string().min(1, "ID Catatan wajib diisi"),
  userNote: z.string().optional(),
  isResolved: z.boolean().optional(),
  scoreAfter: z.number().optional(),
});

/**
 * GET /api/notes?familyCode=KWL-482&householdId=...
 * Mengambil atau membuat Household beserta riwayat CaptureNote[] dan PersonalAdvisory[]
 * untuk mendukung Zero-Friction Identity ("Kode Rumah") & sinkronisasi lintas perangkat.
 */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const familyCode = searchParams.get("familyCode") || undefined;
    const householdId = searchParams.get("householdId") || undefined;
    const rtCode = searchParams.get("rtCode") || undefined;
    const vulnerabilityType = searchParams.get("vulnerabilityType") || undefined;

    const household = await householdRepository.findOrCreateHousehold({
      familyCode,
      householdId,
      rtCode,
      vulnerabilityType,
    });

    return NextResponse.json({
      household,
      notes: household.notes,
      latestAdvisory: household.advisories[0] || household.notes[0]?.advisory || null,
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

/**
 * PATCH /api/notes
 * Memperbarui catatan tambahan keluarga (userNote), status perbaikan (isResolved),
 * dan skor sesudah perbaikan (scoreAfter) secara real-time.
 */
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

    return NextResponse.json({
      note: updated.note,
      household: updated.household,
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
