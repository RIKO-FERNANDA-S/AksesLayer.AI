// app/dashboard/rt/RtDashboardClient.tsx
"use client";

import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { StaffSessionPayload } from "@/lib/auth-security";
import type { SanitizedRtHouseholdItem } from "@/lib/prisma";
import {
  ShieldCheck,
  Users,
  LogOut,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
} from "lucide-react";

interface RtDashboardClientProps {
  official: StaffSessionPayload;
  initialHouseholds: SanitizedRtHouseholdItem[];
}

export function RtDashboardClient({
  official,
  initialHouseholds,
}: RtDashboardClientProps) {
  const router = useRouter();
  const [households] = useState<SanitizedRtHouseholdItem[]>(initialHouseholds);
  const [riskFilter, setRiskFilter] = useState<"ALL" | "Tinggi" | "Sedang" | "Aman">("ALL");
  const [dispatchedMap, setDispatchedMap] = useState<Record<string, boolean>>({});
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    await fetch("/api/auth/staff-logout", { method: "POST" });
    router.push("/petugas/login");
    router.refresh();
  };

  const stats = useMemo(() => {
    return {
      total: households.length,
      tinggi: households.filter((h) => h.riskLevel === "Tinggi").length,
      sedang: households.filter((h) => h.riskLevel === "Sedang").length,
      aman: households.filter((h) => h.riskLevel === "Aman").length,
    };
  }, [households]);

  const filteredHouseholds = useMemo(() => {
    if (riskFilter === "ALL") return households;
    return households.filter((h) => h.riskLevel === riskFilter);
  }, [households, riskFilter]);

  const mapVulnerabilityLabel = (v: string) => {
    const clean = v.toUpperCase();
    if (clean.includes("KURSI_RODA")) return "Pengguna Kursi Roda";
    if (clean.includes("PENGLIHATAN")) return "Gangguan Penglihatan / Tunanetra";
    if (clean.includes("BEDRIDDEN")) return "Tirah Baring (Bedridden)";
    return "Lansia Mandiri / Tongkat Jalan";
  };

  return (
    <div className="min-h-screen bg-[#FBFBFB] text-[#151419] font-sans pb-16">
      {/* Top Operational Bar */}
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
                  Dasbor Siaga Evakuasi &bull; {official.name}
                </h1>
                <span className="px-2.5 py-0.5 rounded bg-[#151419] text-white font-mono text-xs font-bold">
                  {official.areaCode}
                </span>
              </div>
              <p className="text-sm text-[#6A7678]">
                Akses Terbatas Pengurus RT &bull; Hanya Menampilkan Kebutuhan
                Logistik Penjemputan
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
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
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 mt-6 space-y-6">
        {/* Banner Jaminan Privasi (Strict Data Boundary) */}
        <div className="p-5 rounded-2xl border border-[#262626] bg-white flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="w-11 h-11 rounded-xl bg-[#16A34A] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" strokeWidth={1.75} />
            </span>
            <div>
              <strong className="text-[18px] font-black text-[#151419] block">
                Batas Privasi Ketat Aktif (Zero Personal Note Exposure)
              </strong>
              <p className="text-base text-[#6A7678]">
                Kode Rumah disamarkan sebagian. Foto kamar tidur, ringkasan
                interior, dan catatan pribadi keluarga{" "}
                <strong className="text-[#151419]">
                  tidak pernah dikirimkan
                </strong>{" "}
                ke dasbor RT.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 w-full md:w-auto text-center">
            <div className="p-3 rounded-xl border border-[#262626] bg-[#FEF2F2]">
              <div className="text-2xl font-black text-[#DC2626]">
                {stats.tinggi}
              </div>
              <div className="text-xs font-bold text-[#151419]">
                Risiko Tinggi
              </div>
            </div>
            <div className="p-3 rounded-xl border border-[#262626] bg-[#FFF7ED]">
              <div className="text-2xl font-black text-[#F56E0F]">
                {stats.sedang}
              </div>
              <div className="text-xs font-bold text-[#151419]">
                Risiko Sedang
              </div>
            </div>
            <div className="p-3 rounded-xl border border-[#262626] bg-[#F0FDF4]">
              <div className="text-2xl font-black text-[#16A34A]">
                {stats.aman}
              </div>
              <div className="text-xs font-bold text-[#151419]">
                Sudah Aman
              </div>
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="bg-white p-4 rounded-2xl border border-[#262626] flex flex-wrap items-center gap-2">
          {(["ALL", "Tinggi", "Sedang", "Aman"] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setRiskFilter(level)}
              className={`min-h-[48px] px-4 py-2 rounded-xl text-base font-bold transition-colors cursor-pointer ${
                riskFilter === level
                  ? "bg-[#151419] text-white"
                  : "bg-[#FBFBFB] text-[#151419] border border-[#262626]/20 hover:bg-neutral-100"
              }`}
            >
              {level === "ALL"
                ? `Semua Unit (${stats.total})`
                : `Risiko ${level}`}
            </button>
          ))}
        </div>

        {/* Daftar Antrean Prioritas Penjemputan RT */}
        <div className="space-y-4">
          {filteredHouseholds.map((item, idx) => {
            const isDispatched = Boolean(dispatchedMap[item.id]);
            return (
              <article
                key={item.id}
                className="p-6 rounded-2xl border border-[#262626] bg-white flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6"
              >
                <div className="space-y-3 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="px-3 py-1 rounded-lg bg-[#151419] text-white font-mono text-sm font-black">
                      Prioritas #{idx + 1}
                    </span>
                    <span className="font-mono text-lg font-black text-[#151419]">
                      Unit Rumah: {item.maskedCode}
                    </span>
                    <span
                      className={`px-3 py-1 rounded-lg text-xs font-black uppercase ${
                        item.riskLevel === "Tinggi"
                          ? "bg-[#DC2626] text-white"
                          : item.riskLevel === "Sedang"
                          ? "bg-[#F56E0F] text-white"
                          : "bg-[#16A34A] text-white"
                      }`}
                    >
                      Risiko {item.riskLevel}
                    </span>
                    {item.hasResolvedNotes && (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#F0FDF4] border border-[#16A34A] text-[#166534] text-xs font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Sudah Merapikan Jalur</span>
                      </span>
                    )}
                  </div>

                  <div className="text-[18px] text-[#151419] flex flex-wrap items-center gap-x-4 gap-y-1 font-medium">
                    <span>
                      <strong>Kategori Mobilitas:</strong>{" "}
                      {mapVulnerabilityLabel(item.vulnerabilityType)}
                    </span>
                    <span>&bull;</span>
                    <span>
                      <strong>Pendamping di Rumah:</strong>{" "}
                      {item.companionCount} Orang
                    </span>
                  </div>

                  {/* Sanitized Public Evacuation Logistics Label */}
                  <div className="p-4 rounded-xl bg-[#FBFBFB] border border-[#262626] flex items-center gap-3">
                    <Users
                      className="w-6 h-6 text-[#F56E0F] shrink-0"
                      strokeWidth={1.75}
                    />
                    <div className="text-[18px] text-[#151419]">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#6A7678] block">
                        Instruksi Penjemputan Relawan RT:
                      </span>
                      <strong className="font-black">
                        {item.publicLogisticsLabel}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between w-full lg:w-auto gap-4 border-t lg:border-t-0 pt-4 lg:pt-0 border-[#E4E4E7]">
                  <div className="text-left lg:text-right">
                    <span className="text-xs font-bold uppercase text-[#6A7678] block">
                      Nilai Prioritas
                    </span>
                    <span className="text-3xl font-black text-[#151419]">
                      {item.latestScore}
                    </span>
                    <span className="text-sm text-[#6A7678]"> / 100</span>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setDispatchedMap((prev) => ({
                        ...prev,
                        [item.id]: !prev[item.id],
                      }))
                    }
                    className={`min-h-[48px] px-5 py-2.5 rounded-xl font-bold text-base transition-colors cursor-pointer flex items-center gap-2 ${
                      isDispatched
                        ? "bg-[#16A34A] text-white"
                        : "bg-[#F56E0F] hover:bg-[#D95D07] text-white"
                    }`}
                  >
                    {isDispatched ? (
                      <>
                        <CheckCircle2 className="w-5 h-5" />
                        <span>Regu Penjemput Siaga</span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-5 h-5" />
                        <span>Siagakan Relawan RT</span>
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </main>
    </div>
  );
}
