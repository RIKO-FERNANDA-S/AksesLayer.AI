// app/api/rt/kelurahan-link/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { householdRepository } from "@/lib/prisma";
import {
  STAFF_COOKIE_NAME,
  StaffSessionPayload,
  verifyToken,
} from "@/lib/auth-security";

/**
 * POST /api/rt/kelurahan-link
 * Membuat tautan laporan kesiapsiagaan Kelurahan berbasis token berlaku 7 hari
 * tanpa mengharuskan Lurah / Staf Kelurahan membuat akun baru, lengkap dengan format pesan WhatsApp.
 */
export async function POST(req: Request) {
  const cookieStore = await cookies();
  const token = cookieStore.get(STAFF_COOKIE_NAME)?.value;
  const session = verifyToken<StaffSessionPayload>(token);

  if (!session || session.role !== "RT") {
    return NextResponse.json(
      { error: "Hanya Pengurus RT resmi yang dapat menerbitkan laporan Kelurahan." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const origin =
      body.origin ||
      req.headers.get("origin") ||
      process.env.NEXT_PUBLIC_APP_URL ||
      "http://localhost:3000";

    const officialAccount = await householdRepository.findOfficialById(
      session.officialId
    );
    const kelurahanCode = officialAccount?.kelurahanCode || "KEL-KETINTANG";
    const kelurahanName =
      kelurahanCode === "KEL-KETINTANG"
        ? "Kelurahan Ketintang, Kec. Gayungan, Surabaya"
        : kelurahanCode;

    const createdLink = await householdRepository.createKelurahanReportLink({
      kelurahanCode,
      kelurahanName,
      createdByOfficialId: session.officialId,
      expiresInDays: 7,
    });

    const reportCheck = await householdRepository.getKelurahanReportByToken(
      createdLink.token
    );

    const reportUrl = `${origin}/laporan/kelurahan/${createdLink.token}`;

    let summaryText = `Laporan Kesiapsiagaan Warga Rentan SIKAWAL (${session.areaCode})`;
    if (reportCheck.status === "VALID") {
      const r = reportCheck.report;
      summaryText = [
        `*LAPORAN KESIAPSIAGAAN EVAKUASI WARGA RENTAN — SIKAWAL*`,
        `Wilayah: *${kelurahanName}* (Pengirim: ${session.name})`,
        ``,
        `*Ringkasan Kesiapsiagaan Saat Ini:*`,
        `• Total Rumah Rentan Terdata: ${r.totalHouseholds} Rumah`,
        `• Risiko Tinggi (Merah): ${r.riskBreakdown.tinggi} Rumah`,
        `• Risiko Sedang (Oranye): ${r.riskBreakdown.sedang} Rumah`,
        `• Jalur Sudah Aman (Hijau): ${r.riskBreakdown.aman} Rumah`,
        ``,
        `*Kebutuhan Alat Bantu Evakuasi Darurat:*`,
        `• Kursi Roda: ${r.equipmentNeeds.kursiRoda} Unit`,
        `• Tandu Evakuasi: ${r.equipmentNeeds.tandu} Unit`,
        `• Papan Ramp Portabel: ${r.equipmentNeeds.papanRamp} Unit`,
        `• Personel Relawan Siaga: ${r.equipmentNeeds.relawanEvakuasi} Orang`,
        ``,
        `Buka & Unduh Laporan Resmi (PDF / CSV, berlaku 7 hari tanpa login):`,
        reportUrl,
      ].join("\n");
    }

    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(summaryText)}`;

    return NextResponse.json({
      success: true,
      link: createdLink,
      reportUrl,
      whatsappUrl,
      summaryText,
    });
  } catch (err: unknown) {
    console.error("[RT Kelurahan Link API] Error:", err);
    return NextResponse.json(
      { error: "Gagal membuat tautan laporan Kelurahan." },
      { status: 500 }
    );
  }
}
