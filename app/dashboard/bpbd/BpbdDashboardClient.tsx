// app/dashboard/bpbd/BpbdDashboardClient.tsx
"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { clearLocalSession, saveLocalSession } from "@/lib/local-session";
import type { StaffSessionPayload } from "@/lib/auth-security";
import type { AggregatedBpbdStats } from "@/lib/prisma";
import {
  DashboardLayout,
  type DashboardNavItem,
} from "@/components/dashboard/DashboardLayout";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { StatCard } from "@/components/dashboard/StatCard";
import { DashboardWidget } from "@/components/dashboard/DashboardWidget";
import { MaterialIcon } from "@/components/dashboard/MaterialIcon";
import { AccessibilityBar } from "@/components/warga/AccessibilityBar";

export type BpbdSection = "overview" | "analitik" | "klaster";

interface BpbdDashboardClientProps {
  section?: BpbdSection;
  official: StaffSessionPayload;
  stats: AggregatedBpbdStats;
}

export function BpbdDashboardClient({
  section = "overview",
  official,
  stats,
}: BpbdDashboardClientProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (official.role === "BPBD") {
      saveLocalSession("BPBD", "/dashboard/bpbd");
    }
  }, [official.role]);

  const handleLogout = async () => {
    setLoggingOut(true);
    clearLocalSession();
    try {
      await fetch("/api/auth/staff-logout", { method: "POST" });
    } catch {
      // Ignore offline logout fetch failure
    }
    router.push("/login");
    router.refresh();
  };

  const filteredClusters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return stats.rtClusters;
    return stats.rtClusters.filter((c) => c.rtCode.toLowerCase().includes(q));
  }, [stats.rtClusters, searchQuery]);

  const handleDownloadCsv = () => {
    const headers = [
      "Wilayah_RT_RW",
      "Rumah_Terpantau",
      "Risiko_Tinggi",
      "Sudah_Dirapikan",
      "Kursi_Roda",
      "Papan_Ramp",
      "Relawan_Siaga",
    ];
    const rows = stats.rtClusters.map((c) =>
      [
        c.rtCode,
        c.householdCount,
        c.highRiskCount,
        c.resolvedCount,
        c.kursiRodaNeeded,
        c.papanRampNeeded,
        c.relawanNeeded,
      ].join(",")
    );
    const csvContent = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rekap-bpbd-${official.areaCode.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const navItems: DashboardNavItem[] = [
    {
      id: "overview",
      label: "Ringkasan Wilayah",
      icon: "dashboard",
      href: "/dashboard/bpbd",
      active: section === "overview",
    },
    {
      id: "analitik",
      label: "Analitik Risiko",
      icon: "trending_down",
      href: "/dashboard/bpbd/analitik",
      active: section === "analitik",
    },
    {
      id: "klaster",
      label: "Klaster RT/RW",
      icon: "corporate_fare",
      href: "/dashboard/bpbd/klaster",
      active: section === "klaster",
    },
  ];

  const pageMeta: Record<BpbdSection, { title: string; description: string }> = {
    overview: {
      title: "Ringkasan Wilayah BPBD",
      description: `${official.name} (${official.areaCode}) — Rekapitulasi kesiapsiagaan dan alokasi logistik darurat tingkat kota.`,
    },
    analitik: {
      title: "Analitik Risiko Before–After",
      description:
        "Evaluasi efektivitas perbaikan mandiri warga dan distribusi risiko di seluruh klaster RT/RW.",
    },
    klaster: {
      title: "Distribusi Klaster RT/RW",
      description:
        "Rincian kebutuhan kursi roda, papan ramp, dan personel relawan per klaster wilayah.",
    },
  };

  const totalMonitored = Math.max(stats.totalHouseholdsMonitored, 1);

  return (
    <DashboardLayout
      navItems={navItems}
      userName={official.name}
      userRoleLabel={`Admin BPBD • ${official.areaCode}`}
      userInitials="BP"
      searchPlaceholder="Cari kode klaster RT/RW..."
      searchValue={searchQuery}
      onSearchChange={setSearchQuery}
      onLogout={handleLogout}
      loggingOut={loggingOut}
      accessibilityBar={
        <AccessibilityBar
          textScaleOnly
          ariaLabel="Pengaturan Besar Kecil Teks Dasbor BPBD"
        />
      }
      statusPill={
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#ECF7EE] border border-[#B7E0C0] text-[#166534] text-[14px] font-bold">
          <MaterialIcon name="shield" className="text-[18px]" />
          Agregasi Anonim
        </span>
      }
    >
      <DashboardHeader
        title={pageMeta[section].title}
        description={pageMeta[section].description}
        action={
          <>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="min-h-[48px] px-5 rounded-full border-2 border-[#4330AB] bg-white hover:bg-[#F1EEFF] text-[#4330AB] font-bold text-[15px] inline-flex items-center gap-2 cursor-pointer"
            >
              <MaterialIcon name="download" className="text-[20px]" />
              <span>Unduh CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[48px] px-5 rounded-full bg-[#A21CAD] hover:bg-[#7E008A] text-white font-bold text-[15px] inline-flex items-center gap-2 cursor-pointer"
            >
              <MaterialIcon name="print" className="text-[20px]" />
              <span>Cetak / PDF Rekap</span>
            </button>
          </>
        }
      />

      {section === "overview" ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              label="Rumah Rentan Terpantau"
              value={stats.totalHouseholdsMonitored}
              unit="rumah"
              hint={`${stats.riskBreakdown.tinggi} tinggi • ${stats.riskBreakdown.aman} aman`}
              icon="home"
              tone="primary"
            />
            <StatCard
              label="Penurunan Risiko Before-After"
              value={`-${stats.averageRiskReductionPercent}%`}
              hint={`Skor ${stats.averageScoreBefore} → ${stats.averageScoreAfter}`}
              icon="trending_down"
              tone="safe"
            />
            <StatCard
              label="Kebutuhan Kursi Roda"
              value={stats.assistiveEquipmentTotals.kursiRoda}
              unit="unit"
              hint={`+ ${stats.assistiveEquipmentTotals.papanRamp} papan ramp`}
              icon="accessible"
              tone="warning"
            />
            <StatCard
              label="Kebutuhan Relawan Siaga"
              value={stats.assistiveEquipmentTotals.relawanEvakuasi}
              unit="orang"
              hint="Penjemputan serentak"
              icon="groups"
              tone="primary"
            />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <DashboardWidget
              title="Ringkasan Alokasi Logistik & CSR"
              subtitle="Total estimasi alat bantu evakuasi tingkat wilayah."
              icon="inventory_2"
              headerAction={
                <Link
                  href="/dashboard/bpbd/klaster"
                  className="min-h-[40px] px-4 rounded-full border border-[#4330AB] text-[#4330AB] hover:bg-[#F1EEFF] font-bold text-[14px] inline-flex items-center gap-1"
                >
                  <span>Lihat Per Klaster</span>
                  <MaterialIcon name="arrow_forward" className="text-[16px]" />
                </Link>
              }
              className="xl:col-span-7"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="p-4 rounded-[16px] bg-[#FBFBFB] border border-[#E4E2F2] space-y-1">
                  <span className="text-[14px] font-bold text-[#474553]">
                    Kursi Roda
                  </span>
                  <p className="text-[32px] font-extrabold text-[#4330AB] tabular-nums">
                    {stats.assistiveEquipmentTotals.kursiRoda}
                  </p>
                  <span className="text-[13px] text-[#474553]">unit</span>
                </div>
                <div className="p-4 rounded-[16px] bg-[#FBFBFB] border border-[#E4E2F2] space-y-1">
                  <span className="text-[14px] font-bold text-[#474553]">
                    Papan Ramp
                  </span>
                  <p className="text-[32px] font-extrabold text-[#B45309] tabular-nums">
                    {stats.assistiveEquipmentTotals.papanRamp}
                  </p>
                  <span className="text-[13px] text-[#474553]">unit</span>
                </div>
                <div className="p-4 rounded-[16px] bg-[#FBFBFB] border border-[#E4E2F2] space-y-1">
                  <span className="text-[14px] font-bold text-[#474553]">
                    Relawan Siaga
                  </span>
                  <p className="text-[32px] font-extrabold text-[#166534] tabular-nums">
                    {stats.assistiveEquipmentTotals.relawanEvakuasi}
                  </p>
                  <span className="text-[13px] text-[#474553]">orang</span>
                </div>
              </div>
            </DashboardWidget>

            <DashboardWidget
              title="Kepatuhan Privasi Wilayah"
              subtitle="Zero Individual Data Exposure"
              icon="verified_user"
              headerAction={
                <Link
                  href="/dashboard/bpbd/analitik"
                  className="text-[14px] font-bold text-[#4330AB] hover:underline"
                >
                  Analitik Risiko
                </Link>
              }
              className="xl:col-span-5"
            >
              <div className="space-y-3 text-[15px] text-[#474553]">
                <div className="p-3.5 rounded-[14px] bg-[#ECF7EE] border border-[#B7E0C0] text-[#166534] font-bold">
                  0 NIK &bull; 0 Foto Kamar &bull; 0 Catatan Pribadi
                </div>
                <p>
                  Dasbor BPBD hanya menampilkan agregat klaster RT/RW untuk
                  koordinasi logistik darurat sesuai standar BNPB dan PUPR.
                </p>
              </div>
            </DashboardWidget>
          </div>
        </>
      ) : section === "analitik" ? (
        <DashboardWidget
          title="Perbandingan Risiko Wilayah (Before vs After)"
          subtitle="Penurunan rata-rata skor bahaya rumah warga rentan setelah perbaikan mandiri."
          icon="analytics"
        >
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-5 rounded-[18px] bg-[#FEE2E2]/50 border border-[#DC2626]/30 space-y-2">
                <span className="text-[15px] font-bold text-[#991B1B]">
                  Rata-Rata Skor Sebelum Dirapikan
                </span>
                <p className="text-[42px] font-extrabold text-[#DC2626] leading-none tabular-nums">
                  {stats.averageScoreBefore}
                  <span className="text-[18px] font-bold text-[#991B1B]">
                    {" "}
                    / 100
                  </span>
                </p>
                <div className="h-3.5 rounded-full bg-white overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#DC2626]"
                    style={{
                      width: `${Math.min(100, stats.averageScoreBefore)}%`,
                    }}
                  />
                </div>
              </div>

              <div className="p-5 rounded-[18px] bg-[#ECF7EE] border border-[#B7E0C0] space-y-2">
                <span className="text-[15px] font-bold text-[#166534]">
                  Rata-Rata Skor Sesudah Dirapikan
                </span>
                <p className="text-[42px] font-extrabold text-[#166534] leading-none tabular-nums">
                  {stats.averageScoreAfter}
                  <span className="text-[18px] font-bold text-[#166534]">
                    {" "}
                    / 100
                  </span>
                </p>
                <div className="h-3.5 rounded-full bg-white overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#166534]"
                    style={{
                      width: `${Math.min(100, stats.averageScoreAfter)}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3.5">
              {[
                {
                  label: "Risiko Tinggi (Merah)",
                  value: stats.riskBreakdown.tinggi,
                  bar: "bg-[#DC2626]",
                },
                {
                  label: "Risiko Sedang (Oranye)",
                  value: stats.riskBreakdown.sedang,
                  bar: "bg-[#D97706]",
                },
                {
                  label: "Rumah Sudah Aman (Hijau)",
                  value: stats.riskBreakdown.aman,
                  bar: "bg-[#166534]",
                },
              ].map((row) => {
                const pct = Math.round((row.value / totalMonitored) * 100);
                return (
                  <div key={row.label} className="space-y-1.5">
                    <div className="flex justify-between text-[15px] font-bold">
                      <span className="text-[#1C1A27]">{row.label}</span>
                      <span className="text-[#474553] tabular-nums">
                        {row.value} rumah ({pct}%)
                      </span>
                    </div>
                    <div className="h-3 rounded-full bg-[#EBE5F8] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${row.bar}`}
                        style={{
                          width: `${Math.max(pct, row.value > 0 ? 6 : 0)}%`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </DashboardWidget>
      ) : (
        /* section === "klaster" */
        <DashboardWidget
          title="Distribusi Kebutuhan per Klaster RT/RW"
          subtitle="Rekap anonim per klaster wilayah. Gunakan kotak pencarian di atas untuk memfilter kode RT/RW."
          icon="corporate_fare"
          headerAction={
            <span className="px-3 py-1 rounded-full bg-[#F1EEFF] text-[#4330AB] text-[14px] font-bold">
              {filteredClusters.length} klaster
            </span>
          }
        >
          {filteredClusters.length === 0 ? (
            <div className="rounded-[16px] border border-dashed border-[#C9C4D5] bg-[#FBFBFB] p-6 text-center text-[#474553]">
              Tidak ada klaster RT/RW yang cocok dengan pencarian Anda.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[640px]">
                <thead>
                  <tr className="border-b border-[#E4E2F2] text-[13px] font-bold uppercase text-[#474553]">
                    <th className="py-3 px-3">Wilayah RT/RW</th>
                    <th className="py-3 px-3">Rumah</th>
                    <th className="py-3 px-3">Risiko Tinggi</th>
                    <th className="py-3 px-3">Dirapikan</th>
                    <th className="py-3 px-3">Kursi Roda</th>
                    <th className="py-3 px-3">Ramp</th>
                    <th className="py-3 px-3">Relawan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E2F2] text-[15px]">
                  {filteredClusters.map((c) => (
                    <tr key={c.rtCode} className="hover:bg-[#FBFBFB]">
                      <td className="py-3.5 px-3 font-mono font-bold text-[#4330AB]">
                        {c.rtCode}
                      </td>
                      <td className="py-3.5 px-3 font-bold text-[#1C1A27]">
                        {c.householdCount}
                      </td>
                      <td className="py-3.5 px-3">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#FEE2E2] text-[#991B1B] font-bold text-[13px]">
                          {c.highRiskCount} tinggi
                        </span>
                      </td>
                      <td className="py-3.5 px-3">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#ECF7EE] text-[#166534] font-bold text-[13px]">
                          {c.resolvedCount} aman
                        </span>
                      </td>
                      <td className="py-3.5 px-3 font-bold">
                        {c.kursiRodaNeeded}
                      </td>
                      <td className="py-3.5 px-3 font-bold">
                        {c.papanRampNeeded}
                      </td>
                      <td className="py-3.5 px-3 font-bold">
                        {c.relawanNeeded}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DashboardWidget>
      )}
    </DashboardLayout>
  );
}
