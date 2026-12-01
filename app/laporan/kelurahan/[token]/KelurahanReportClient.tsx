// app/laporan/kelurahan/[token]/KelurahanReportClient.tsx
"use client";

import React from "react";
import Link from "next/link";
import type { KelurahanReportData } from "@/lib/prisma";
import {
  Printer,
  Download,
  ShieldCheck,
  Accessibility,
  Users,
  Building2,
  ArrowLeft,
} from "lucide-react";

interface KelurahanReportClientProps {
  report: KelurahanReportData;
}

export function KelurahanReportClient({ report }: KelurahanReportClientProps) {
  const handlePrintPdf = () => {
    window.print();
  };

  const handleDownloadCsv = () => {
    const headers = [
      "Kode Unit (Tersamar)",
      "Wilayah RT",
      "Area Jalan / Gang",
      "Tingkat Risiko",
      "Skor Prioritas",
      "Kebutuhan Alat Bantu & Relawan",
      "Status Kesiapsiagaan",
    ];

    const rows = report.anonymizedUnits.map((u) => [
      u.unitCode,
      u.rtCode,
      `"${u.streetArea.replace(/"/g, '""')}"`,
      u.riskLevel,
      String(u.latestScore),
      `"${u.publicLogisticsLabel.replace(/"/g, '""')}"`,
      u.statusPerbaikan,
    ]);

    const csvContent =
      "\uFEFF" +
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const linkEl = document.createElement("a");
    linkEl.href = url;
    linkEl.download = `Laporan-SIKAWAL-${report.link.kelurahanCode}.csv`;
    document.body.appendChild(linkEl);
    linkEl.click();
    document.body.removeChild(linkEl);
    URL.revokeObjectURL(url);
  };

  const formattedCreated = new Date(report.link.createdAt).toLocaleDateString(
    "id-ID",
    {
      day: "numeric",
      month: "long",
      year: "numeric",
    }
  );

  const formattedExpires = new Date(report.link.expiresAt).toLocaleDateString(
    "id-ID",
    {
      day: "numeric",
      month: "long",
      year: "numeric",
    }
  );

  return (
    <div className="min-h-screen bg-[#FBFBFB] text-[#151419] font-sans pb-16 print:bg-white print:pb-0">
      {/* Top Action Header (Disembunyikan saat cetak PDF) */}
      <header className="bg-white border-b border-[#262626] px-4 sm:px-8 py-4 print:hidden">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              aria-label="Ke Beranda SIKAWAL"
              className="inline-flex items-center justify-center min-h-[48px] min-w-[48px] rounded-xl border border-[#262626] bg-[#FBFBFB] hover:bg-[#151419] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-5 h-5" strokeWidth={1.75} />
            </Link>
            <div>
              <span className="font-black text-xl text-[#151419] block">
                SIKAWAL &bull; Laporan Kesiapsiagaan Kelurahan
              </span>
              <span className="text-sm text-[#6A7678]">
                Akses Resmi Tanpa Login &bull; Berlaku s/d {formattedExpires}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handlePrintPdf}
              className="inline-flex items-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#F56E0F] hover:bg-[#D95D07] text-white text-[18px] font-bold transition-colors cursor-pointer"
            >
              <Printer className="w-5 h-5" strokeWidth={2} />
              <span>Unduh Laporan PDF</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl border border-[#262626] bg-white hover:bg-[#151419] text-[#151419] hover:text-white text-[18px] font-bold transition-colors cursor-pointer"
            >
              <Download className="w-5 h-5" strokeWidth={2} />
              <span>Unduh Data CSV</span>
            </button>
          </div>
        </div>
      </header>

      {/* Lembar Laporan Resmi (Print-Friendly) */}
      <main className="max-w-5xl mx-auto px-4 sm:px-8 mt-8 space-y-6 print:mt-2 print:px-0">
        {/* Kop Laporan Resmi */}
        <section className="bg-white rounded-2xl border border-[#262626] p-6 sm:p-8 space-y-4 print:rounded-none print:border-b-2 print:border-x-0 print:border-t-0">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#262626] pb-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#F56E0F]">
                Dokumen Rekapitulasi Evakuasi Lokal Anonim
              </span>
              <h1 className="text-2xl sm:text-3xl font-black text-[#151419] mt-1">
                {report.link.kelurahanName}
              </h1>
              <p className="text-[18px] text-[#6A7678]">
                Sistem Kesiapsiagaan Warga Rentan &amp; Evakuasi Lokal (SIKAWAL)
              </p>
            </div>

            <div className="text-left md:text-right text-sm font-mono text-[#151419] space-y-1">
              <div>
                <strong>Diterbitkan oleh:</strong>{" "}
                {report.link.createdByOfficialId}
              </div>
              <div>
                <strong>Tanggal Laporan:</strong> {formattedCreated}
              </div>
              <div>
                <strong>Berlaku Hingga:</strong> {formattedExpires}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3 text-base text-[#151419]">
            <ShieldCheck
              className="w-6 h-6 text-[#16A34A] shrink-0 mt-0.5"
              strokeWidth={1.75}
            />
            <p>
              <strong>Perlindungan Privasi Warga:</strong> Laporan ini disusun
              secara anonim untuk koordinasi Kelurahan, Puskesmas, dan Desa
              Tangguh Bencana (Destana). Nama warga, nomor rumah detail, foto
              interior, dan catatan pribadi keluarga tidak disertakan.
            </p>
          </div>
        </section>

        {/* KPI Kesiapsiagaan & Kebutuhan Alat Bantu */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-[#262626] p-5 space-y-1">
            <span className="text-sm font-bold uppercase text-[#6A7678] block">
              Total Rumah Rentan
            </span>
            <div className="text-3xl font-black text-[#151419]">
              {report.totalHouseholds} Rumah
            </div>
            <p className="text-sm font-bold text-[#DC2626]">
              {report.riskBreakdown.tinggi} Tinggi &bull;{" "}
              <span className="text-[#F56E0F]">
                {report.riskBreakdown.sedang} Sedang
              </span>{" "}
              &bull;{" "}
              <span className="text-[#16A34A]">
                {report.riskBreakdown.aman} Aman
              </span>
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-[#262626] p-5 space-y-1">
            <span className="text-sm font-bold uppercase text-[#6A7678] flex items-center gap-1.5">
              <Accessibility className="w-4 h-4 text-[#F56E0F]" />
              <span>Kebutuhan Kursi Roda</span>
            </span>
            <div className="text-3xl font-black text-[#151419]">
              {report.equipmentNeeds.kursiRoda} Unit
            </div>
            <p className="text-sm text-[#6A7678]">
              Siaga penjemputan mobilitas kursi roda
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-[#262626] p-5 space-y-1">
            <span className="text-sm font-bold uppercase text-[#6A7678] flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-[#DC2626]" />
              <span>Tandu &amp; Papan Ramp</span>
            </span>
            <div className="text-3xl font-black text-[#151419]">
              {report.equipmentNeeds.tandu} Tandu
            </div>
            <p className="text-sm font-bold text-[#F56E0F]">
              + {report.equipmentNeeds.papanRamp} Unit Papan Ramp Portabel
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-[#262626] p-5 space-y-1">
            <span className="text-sm font-bold uppercase text-[#6A7678] flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#16A34A]" />
              <span>Total Relawan Evakuasi</span>
            </span>
            <div className="text-3xl font-black text-[#151419]">
              {report.equipmentNeeds.relawanEvakuasi} Orang
            </div>
            <p className="text-sm text-[#6A7678]">
              Kebutuhan personel regu jemput RT
            </p>
          </div>
        </div>

        {/* Tabel Rekapitulasi Lintas-RT */}
        <section className="bg-white rounded-2xl border border-[#262626] p-6 space-y-4">
          <h2 className="text-xl font-black text-[#151419]">
            Rekapitulasi Kesiapsiagaan &amp; Alat Bantu Lintas-RT
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b-2 border-[#262626] text-sm font-black uppercase text-[#151419]">
                  <th className="py-3 px-3">Wilayah RT</th>
                  <th className="py-3 px-3">Total Unit</th>
                  <th className="py-3 px-3">Risiko Tinggi</th>
                  <th className="py-3 px-3">Sudah Dirapikan</th>
                  <th className="py-3 px-3">Kursi Roda</th>
                  <th className="py-3 px-3">Tandu</th>
                  <th className="py-3 px-3">Papan Ramp</th>
                  <th className="py-3 px-3">Relawan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4E7] text-[18px]">
                {report.rtSummaryRows.map((row) => (
                  <tr key={row.rtCode}>
                    <td className="py-3.5 px-3 font-mono font-black">
                      {row.rtCode}
                    </td>
                    <td className="py-3.5 px-3 font-bold">
                      {row.totalUnits} Rumah
                    </td>
                    <td className="py-3.5 px-3 font-bold text-[#DC2626]">
                      {row.highRiskUnits} Unit
                    </td>
                    <td className="py-3.5 px-3 font-bold text-[#16A34A]">
                      {row.resolvedUnits} Unit
                    </td>
                    <td className="py-3.5 px-3 font-bold">{row.wheelchairs}</td>
                    <td className="py-3.5 px-3 font-bold">{row.stretchers}</td>
                    <td className="py-3.5 px-3 font-bold">{row.ramps}</td>
                    <td className="py-3.5 px-3 font-bold">
                      {row.volunteers} Orang
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Daftar Unit Anonim untuk Lampiran CSV / Cetak */}
        <section className="bg-white rounded-2xl border border-[#262626] p-6 space-y-4">
          <h2 className="text-xl font-black text-[#151419]">
            Lampiran Kebutuhan Logistik Unit Rumah (Anonim)
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b-2 border-[#262626] text-sm font-black uppercase text-[#151419]">
                  <th className="py-3 px-3">Kode Tersamar</th>
                  <th className="py-3 px-3">RT</th>
                  <th className="py-3 px-3">Area Jalan / Gang</th>
                  <th className="py-3 px-3">Risiko</th>
                  <th className="py-3 px-3">Kebutuhan Penjemputan</th>
                  <th className="py-3 px-3">Status Jalur</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4E7] text-base">
                {report.anonymizedUnits.map((u, i) => (
                  <tr key={`${u.unitCode}-${i}`}>
                    <td className="py-3 px-3 font-mono font-bold">
                      {u.unitCode}
                    </td>
                    <td className="py-3 px-3 font-mono">{u.rtCode}</td>
                    <td className="py-3 px-3 font-medium">{u.streetArea}</td>
                    <td className="py-3 px-3 font-bold">{u.riskLevel}</td>
                    <td className="py-3 px-3 font-bold">
                      {u.publicLogisticsLabel}
                    </td>
                    <td className="py-3 px-3">{u.statusPerbaikan}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
