// app/api/dashboard/bpbd/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { householdRepository } from "@/lib/prisma";
import {
  STAFF_COOKIE_NAME,
  StaffSessionPayload,
  verifyToken,
} from "@/lib/auth-security";

/**
 * STRICT DATA BOUNDARY 2: Endpoint Khusus Admin BPBD (/api/dashboard/bpbd)
 * - Wajib terautentikasi dengan role === "BPBD"
 * - Hanya mengembalikan statistik agregat & anonim tingkat kota/wilayah
 * - TIDAK PERNAH mengirimkan daftar catatan rumah individu, Kode Rumah, atau catatan keluarga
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

    if (session.role !== "BPBD") {
      return NextResponse.json(
        {
          error:
            "Akses ditolak: Akun tingkat RT tidak memiliki hak akses ke dasbor agregat kota BPBD.",
        },
        { status: 403 }
      );
    }

    const stats = await householdRepository.getAggregatedBpbdStats(
      session.areaCode
    );

    return NextResponse.json({
      official: session,
      stats,
    });
  } catch (err: unknown) {
    console.error("[BPBD Dashboard API] Error:", err);
    return NextResponse.json(
      { error: "Gagal memuat statistik agregat BPBD." },
      { status: 500 }
    );
  }
}
