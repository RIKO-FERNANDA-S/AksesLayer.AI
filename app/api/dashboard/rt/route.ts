// app/api/dashboard/rt/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { householdRepository } from "@/lib/prisma";
import {
  STAFF_COOKIE_NAME,
  StaffSessionPayload,
  verifyToken,
} from "@/lib/auth-security";

/**
 * STRICT DATA BOUNDARY 1: Endpoint Khusus Pengurus RT (/api/dashboard/rt)
 * - Wajib terautentikasi dengan role === "RT"
 * - Hanya mengembalikan data kesiapsiagaan rumah di areaCode RT tersebut
 * - TIDAK PERNAH mengambil atau mengirimkan aiObservationNote, userNote, atau pinHash
 */
export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(STAFF_COOKIE_NAME)?.value;
    const session = verifyToken<StaffSessionPayload>(token);

    if (!session) {
      return NextResponse.json(
        { error: "Sesi petugas belum aktif. Silakan masuk terlebih dahulu." },
        { status: 401 }
      );
    }

    if (session.role !== "RT") {
      return NextResponse.json(
        {
          error:
            "Akses ditolak: Akun BPBD tidak diizinkan mengakses rincian unit rumah tangga tingkat RT.",
        },
        { status: 403 }
      );
    }

    const households = await householdRepository.getSanitizedRtHouseholds(
      session.areaCode
    );

    return NextResponse.json({
      official: session,
      households,
    });
  } catch (err: unknown) {
    console.error("[RT Dashboard API] Error:", err);
    return NextResponse.json(
      { error: "Gagal memuat data kesiapsiagaan wilayah RT." },
      { status: 500 }
    );
  }
}
