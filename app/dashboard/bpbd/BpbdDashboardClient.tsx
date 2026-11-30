// app/dashboard/bpbd/BpbdDashboardClient.tsx
"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { StaffSessionPayload } from "@/lib/auth-security";
import type { AggregatedBpbdStats } from "@/lib/prisma";
import {
  Building2,
  TrendingDown,
  Accessibility,
  Users,
  ShieldCheck,
  LogOut,
  ArrowLeft,
} from "lucide-react";

interface BpbdDashboardClientProps {
  official: StaffSessionPayload;
  stats: AggregatedBpbdStats;
}

export function BpbdDashboardClient({
  official,
  stats,
}: BpbdDashboardClientProps) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    await fetch("/api/auth/staff-logout", { method: "POST" });
    router.push("/petugas/login");
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-[#FBFBFB] text-[#151419] font-sans pb-16">
      {/* Top Header */}
      <header className="bg-white border-b border-[#262626] sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/sandbox"
              aria-label="Ke Mode Warga"
              className="inline-flex items-center justify-center min-h-[48px] min-w-[48px] rounded-xl border border-[#262626] bg-[#FBFBFB] hover:bg-[#151419] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-5 h-5" strokeWidth={1.75} />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-black text-xl text-[#151419]">
                  Dasbor Analitik Wilayah &bull; {official.name}
                </h1>
                <span className="px-2.5 py-0.5 rounded bg-[#16A34A] text-white font-mono text-xs font-bold">
                  {official.areaCode}
                </span>
              </div>
              <p className="text-sm text-[#6A7678]">
                Statistik Agregat &amp; Anonim Tingkat Kota untuk Alokasi
                Bantuan Alat Bantu &amp; Mitigasi
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="inline-flex items-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl border border-[#262626] bg-white hover:bg-[#DC2626] text-[#151419] hover:text-white text-sm font-bold transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" strokeWidth={1.75} />
            <span>{loggingOut ? "Keluar..." : "Keluar"}</span>
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 mt-6 space-y-6">
        {/* Privacy Guarantee Card */}
        <div className="p-5 rounded-2xl border border-[#262626] bg-white flex items-start gap-3.5">
          <span className="w-11 h-11 rounded-xl bg-[#151419] text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" strokeWidth={1.75} />
          </span>
          <div>
            <strong className="text-[18px] font-black text-[#151419] block">
              Agregasi Anonim Tingkat Wilayah (Zero Individual Data Exposure)
            </strong>
            <p className="text-base text-[#6A7678]">
              Dasbor BPBD hanya menampilkan rekapitulasi angka kesiapsiagaan dan
              total kebutuhan peralatan evakuasi per klaster RT/RW tanpa
              menampilkan identitas atau catatan rumah warga.
            </p>
          </div>
        </div>

        {/* 4 Kartu Metrik Utama (KPI) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-6 rounded-2xl border border-[#262626] bg-white space-y-2">
            <span className="text-sm font-bold uppercase text-[#6A7678] block">
              Total Rumah Rentan Terpantau
            </span>
            <div className="text-4xl font-black text-[#151419]">
              {stats.totalHouseholdsMonitored}{" "}
              <span className="text-base font-bold text-[#6A7678]">Rumah</span>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold pt-1">
              <span className="px-2 py-0.5 rounded bg-[#FEF2F2] text-[#DC2626]">
                {stats.riskBreakdown.tinggi} Tinggi
              </span>
              <span className="px-2 py-0.5 rounded bg-[#FFF7ED] text-[#F56E0F]">
                {stats.riskBreakdown.sedang} Sedang
              </span>
              <span className="px-2 py-0.5 rounded bg-[#F0FDF4] text-[#16A34A]">
                {stats.riskBreakdown.aman} Aman
              </span>
            </div>
          </div>

          <div className="p-6 rounded-2xl border border-[#262626] bg-white space-y-2">
            <span className="text-sm font-bold uppercase text-[#6A7678] flex items-center gap-1.5">
              <TrendingDown className="w-4 h-4 text-[#16A34A]" />
              <span>Penurunan Risiko Before-After</span>
            </span>
            <div className="text-4xl font-black text-[#16A34A]">
              -{stats.averageRiskReductionPercent}%
            </div>
            <p className="text-sm text-[#6A7678]">
              Rata-rata Nilai Risiko:{" "}
              <strong className="text-[#DC2626] line-through">
                {stats.averageScoreBefore}
              </strong>{" "}
              &rarr;{" "}
              <strong className="text-[#16A34A]">
                {stats.averageScoreAfter}
              </strong>
            </p>
          </div>

          <div className="p-6 rounded-2xl border border-[#262626] bg-white space-y-2">
            <span className="text-sm font-bold uppercase text-[#6A7678] flex items-center gap-1.5">
              <Accessibility className="w-4 h-4 text-[#F56E0F]" />
              <span>Kebutuhan Kursi Roda &amp; Ramp</span>
            </span>
            <div className="text-3xl font-black text-[#151419]">
              {stats.assistiveEquipmentTotals.kursiRoda} Kursi Roda
            </div>
            <p className="text-sm font-bold text-[#F56E0F]">
              + {stats.assistiveEquipmentTotals.papanRamp} Unit Papan Ramp
              Portabel
            </p>
          </div>

          <div className="p-6 rounded-2xl border border-[#262626] bg-white space-y-2">
            <span className="text-sm font-bold uppercase text-[#6A7678] flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#151419]" />
              <span>Kebutuhan Personel Relawan</span>
            </span>
            <div className="text-4xl font-black text-[#151419]">
              {stats.assistiveEquipmentTotals.relawanEvakuasi}{" "}
              <span className="text-base font-bold text-[#6A7678]">
                Relawan
              </span>
            </div>
            <p className="text-sm text-[#6A7678]">
              Estimasi personel penjemputan serentak saat sirine darurat
            </p>
          </div>
        </div>

        {/* Tabel Rekapitulasi Logistik per Klaster RT/RW */}
        <section
          aria-labelledby="cluster-table-heading"
          className="bg-white rounded-2xl border border-[#262626] p-6 sm:p-8 space-y-4"
        >
          <div className="flex items-center gap-3 border-b border-[#E4E4E7] pb-4">
            <Building2 className="w-6 h-6 text-[#151419]" strokeWidth={1.75} />
            <div>
              <h2
                id="cluster-table-heading"
                className="text-xl font-black text-[#151419]"
              >
                Distribusi Kebutuhan Alat Bantu &amp; Relawan per Klaster RT/RW
              </h2>
              <p className="text-base text-[#6A7678]">
                Data agregat untuk pengiriman logistik darurat BPBD dan program
                bantuan papan ramp CSR.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b-2 border-[#262626] text-sm font-black uppercase text-[#151419]">
                  <th className="py-3.5 px-4">Wilayah RT / RW</th>
                  <th className="py-3.5 px-4">Rumah Terpantau</th>
                  <th className="py-3.5 px-4">Risiko Tinggi</th>
                  <th className="py-3.5 px-4">Sudah Dirapikan</th>
                  <th className="py-3.5 px-4">Kursi Roda</th>
                  <th className="py-3.5 px-4">Papan Ramp</th>
                  <th className="py-3.5 px-4">Relawan Siaga</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4E7] text-[18px]">
                {stats.rtClusters.map((c) => (
                  <tr key={c.rtCode} className="hover:bg-[#FBFBFB]">
                    <td className="py-4 px-4 font-mono font-black text-[#151419]">
                      {c.rtCode}
                    </td>
                    <td className="py-4 px-4 font-bold">
                      {c.householdCount} Rumah
                    </td>
                    <td className="py-4 px-4">
                      <span className="px-3 py-1 rounded-lg bg-[#FEF2F2] text-[#DC2626] font-bold text-sm">
                        {c.highRiskCount} Prioritas Merah
                      </span>
                    </td>
                    <td className="py-4 px-4">
                      <span className="px-3 py-1 rounded-lg bg-[#F0FDF4] text-[#16A34A] font-bold text-sm">
                        {c.resolvedCount} Rumah
                      </span>
                    </td>
                    <td className="py-4 px-4 font-bold">
                      {c.kursiRodaNeeded} Unit
                    </td>
                    <td className="py-4 px-4 font-bold">
                      {c.papanRampNeeded} Unit
                    </td>
                    <td className="py-4 px-4 font-bold">
                      {c.relawanNeeded} Orang
                    </td>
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
