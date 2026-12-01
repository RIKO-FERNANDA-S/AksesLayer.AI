// app/dashboard/rt/RtDashboardClient.tsx
"use client";

import React, { useState, useMemo, useCallback } from "react";
import dynamic from "next/dynamic";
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
  MapPin,
  Send,
  ExternalLink,
} from "lucide-react";

const RtInteractiveMap = dynamic(
  () => import("@/components/rt/RtInteractiveMap"),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-[380px] sm:h-[440px] rounded-2xl border border-[#262626] bg-white flex items-center justify-center p-6 text-[18px] font-bold text-[#151419]">
        Memuat Peta Jalan &amp; Gang Wilayah RT (OpenStreetMap)...
      </div>
    ),
  }
);

interface RtDashboardClientProps {
  official: StaffSessionPayload;
  initialHouseholds: SanitizedRtHouseholdItem[];
}

export function RtDashboardClient({
  official,
  initialHouseholds,
}: RtDashboardClientProps) {
  const router = useRouter();
  const [households, setHouseholds] =
    useState<SanitizedRtHouseholdItem[]>(initialHouseholds);
  const [riskFilter, setRiskFilter] = useState<
    "ALL" | "Tinggi" | "Sedang" | "Aman"
  >("ALL");
  const [selectedHouseholdId, setSelectedHouseholdId] = useState<string | null>(
    initialHouseholds[0]?.id || null
  );
  const [dispatchedMap, setDispatchedMap] = useState<Record<string, boolean>>(
    {}
  );
  const [loggingOut, setLoggingOut] = useState(false);

  // Status simpan geser pin & tautan laporan Kelurahan
  const [mapNotice, setMapNotice] = useState<string | null>(null);
  const [generatingWaLink, setGeneratingWaLink] = useState(false);
  const [generatedReportUrl, setGeneratedReportUrl] = useState<string | null>(
    null
  );

  const handleLogout = async () => {
    setLoggingOut(true);
    await fetch("/api/auth/staff-logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const handlePinMoved = useCallback(
    async (householdId: string, newLat: number, newLng: number) => {
      // Optimistic update di UI
      setHouseholds((prev) =>
        prev.map((h) =>
          h.id === householdId
            ? {
                ...h,
                latitude: Number(newLat.toFixed(6)),
                longitude: Number(newLng.toFixed(6)),
              }
            : h
        )
      );

      try {
        const res = await fetch(`/api/rt/households/${householdId}/location`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            latitude: newLat,
            longitude: newLng,
          }),
        });
        const data = await res.json();
        if (res.ok && data.household) {
          setHouseholds((prev) =>
            prev.map((h) => (h.id === householdId ? data.household : h))
          );
          setMapNotice(
            `Titik lokasi rumah ${data.household.familyCode} (${data.household.streetAddress}) berhasil diperbarui.`
          );
          setTimeout(() => setMapNotice(null), 4000);
        }
      } catch {
        setMapNotice("Gagal menyimpan perubahan koordinat ke server.");
      }
    },
    []
  );

  const handleSendKelurahanWhatsApp = async () => {
    setGeneratingWaLink(true);
    setMapNotice(null);
    try {
      const origin =
        typeof window !== "undefined" ? window.location.origin : "";
      const res = await fetch("/api/rt/kelurahan-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ origin }),
      });
      const data = await res.json();
      if (res.ok && data.whatsappUrl) {
        setGeneratedReportUrl(data.reportUrl);
        window.open(data.whatsappUrl, "_blank", "noopener,noreferrer");
      } else {
        setMapNotice(
          data.error || "Gagal membuat tautan laporan Kelurahan."
        );
      }
    } catch {
      setMapNotice("Kendala jaringan saat membuat tautan laporan Kelurahan.");
    } finally {
      setGeneratingWaLink(false);
    }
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

  return (
    <div className="min-h-screen bg-[#FBFBFB] text-[#151419] font-sans pb-16">
      {/* Top Operational Bar */}
      <header className="bg-white border-b border-[#262626] sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/warga"
              aria-label="Ke Mode Warga"
              className="inline-flex items-center justify-center min-h-[48px] min-w-[48px] rounded-xl border border-[#262626] bg-[#FBFBFB] hover:bg-[#151419] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-5 h-5" strokeWidth={1.75} />
            </Link>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-black text-xl text-[#151419]">
                  SIKAWAL &bull; {official.name}
                </h1>
                <span className="px-2.5 py-0.5 rounded bg-[#151419] text-white font-mono text-xs font-bold">
                  {official.areaCode}
                </span>
              </div>
              <p className="text-sm text-[#6A7678]">
                Sistem Kesiapsiagaan Warga Rentan &amp; Evakuasi Lokal
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Tombol Kirim Laporan Kelurahan ke WhatsApp */}
            <button
              type="button"
              onClick={handleSendKelurahanWhatsApp}
              disabled={generatingWaLink}
              className="inline-flex items-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-base font-bold transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" strokeWidth={2} />
              <span>
                {generatingWaLink
                  ? "Menyiapkan Tautan..."
                  : "Kirim Laporan Kelurahan ke WhatsApp"}
              </span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex items-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl border border-[#262626] bg-white hover:bg-[#DC2626] text-[#151419] hover:text-white text-base font-bold transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.75} />
              <span>{loggingOut ? "Keluar..." : "Keluar"}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 mt-6 space-y-6">
        {/* Banner Tautan Laporan Kelurahan Berhasil Dibuat */}
        {generatedReportUrl && (
          <div
            role="status"
            className="p-5 rounded-2xl border-2 border-[#16A34A] bg-[#F0FDF4] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div>
              <strong className="text-[18px] font-black text-[#151419] block">
                Tautan Laporan Resmi Kelurahan (Berlaku 7 Hari) Siap Dibagikan!
              </strong>
              <p className="text-base text-[#151419] mt-0.5 break-all">
                {generatedReportUrl}
              </p>
            </div>
            <Link
              href={generatedReportUrl}
              target="_blank"
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#151419] text-white text-base font-bold shrink-0"
            >
              <span>Buka Halaman Laporan</span>
              <ExternalLink className="w-4 h-4" />
            </Link>
          </div>
        )}

        {mapNotice && (
          <div
            role="status"
            aria-live="polite"
            className="p-4 rounded-xl border border-[#262626] bg-white text-[18px] font-bold text-[#151419] flex items-center gap-2.5"
          >
            <CheckCircle2 className="w-5 h-5 text-[#16A34A] shrink-0" />
            <span>{mapNotice}</span>
          </div>
        )}

        {/* Banner Jaminan Privasi & KPI */}
        <div className="p-5 rounded-2xl border border-[#262626] bg-white flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="w-11 h-11 rounded-xl bg-[#16A34A] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" strokeWidth={1.75} />
            </span>
            <div>
              <strong className="text-[18px] font-black text-[#151419] block">
                Batas Privasi Ketat Pengurus RT Aktif
              </strong>
              <p className="text-base text-[#6A7678]">
                Hanya menampilkan Kode Rumah, Alamat Gang, Nilai Risiko,
                Titik Peta, dan Kebutuhan Alat Bantu. Foto kamar dan catatan
                pribadi keluarga{" "}
                <strong className="text-[#151419]">
                  tidak pernah dikirimkan
                </strong>
                .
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

        {/* SECTION PETA JALAN & GANG INTERAKTIF RT (LEAFLET + OPENSTREETMAP) */}
        <section
          aria-labelledby="rt-map-heading"
          className="bg-white rounded-2xl border border-[#262626] p-6 space-y-4"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#F56E0F]">
                Peta Titik Penjemputan Evakuasi Lokal
              </span>
              <h2
                id="rt-map-heading"
                className="text-xl sm:text-2xl font-black text-[#151419]"
              >
                Peta Alamat Jalan &amp; Gang Wilayah {official.areaCode}
              </h2>
              <p className="text-[18px] text-[#6A7678]">
                Klik baris warga di bawah untuk menyorot rumah di peta, atau{" "}
                <strong className="text-[#151419]">
                  geser pin pada peta
                </strong>{" "}
                untuk menyesuaikan titik tepat mulut gang/pintu rumah.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-sm font-bold">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#262626] bg-[#FEF2F2]">
                <span className="w-3 h-3 rounded-full bg-[#DC2626]" />
                <span>Merah: Risiko Tinggi</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#262626] bg-[#FFF7ED]">
                <span className="w-3 h-3 rounded-full bg-[#F56E0F]" />
                <span>Oranye: Sedang</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#262626] bg-[#F0FDF4]">
                <span className="w-3 h-3 rounded-full bg-[#16A34A]" />
                <span>Hijau: Sudah Dirapikan</span>
              </span>
            </div>
          </div>

          <RtInteractiveMap
            households={filteredHouseholds}
            selectedHouseholdId={selectedHouseholdId}
            onSelectHousehold={(id) => setSelectedHouseholdId(id)}
            onPinMoved={handlePinMoved}
          />
        </section>

        {/* Filter Bar */}
        <div className="bg-white p-4 rounded-2xl border border-[#262626] flex flex-wrap items-center gap-2">
          {(["ALL", "Tinggi", "Sedang", "Aman"] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setRiskFilter(level)}
              className={`min-h-[48px] px-4 py-2 rounded-xl text-[18px] font-bold transition-colors cursor-pointer ${
                riskFilter === level
                  ? "bg-[#151419] text-white"
                  : "bg-[#FBFBFB] text-[#151419] border border-[#262626]/20 hover:bg-neutral-100"
              }`}
            >
              {level === "ALL"
                ? `Semua Rumah (${stats.total})`
                : `Risiko ${level}`}
            </button>
          ))}
        </div>

        {/* Daftar Antrean Prioritas Penjemputan RT (Tersinkronisasi dengan Peta) */}
        <div className="space-y-4">
          {filteredHouseholds.map((item, idx) => {
            const isDispatched = Boolean(dispatchedMap[item.id]);
            const isSelected = item.id === selectedHouseholdId;

            return (
              <article
                key={item.id}
                onClick={() => setSelectedHouseholdId(item.id)}
                className={`p-6 rounded-2xl border bg-white flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 transition-colors cursor-pointer ${
                  isSelected
                    ? "border-2 border-[#F56E0F] bg-[#FFF7ED]/30"
                    : "border-[#262626]"
                }`}
              >
                <div className="space-y-3 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="px-3 py-1 rounded-lg bg-[#151419] text-white font-mono text-sm font-black">
                      Prioritas #{idx + 1}
                    </span>
                    <span className="font-mono text-lg font-black text-[#151419]">
                      Kode Rumah: {item.familyCode}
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

                  {/* Alamat Jalan / Gang & Koordinat */}
                  <div className="flex flex-wrap items-center gap-2 text-[18px] font-bold text-[#151419]">
                    <MapPin
                      className="w-5 h-5 text-[#F56E0F] shrink-0"
                      strokeWidth={2}
                    />
                    <span>{item.streetAddress}</span>
                    <span className="font-mono text-xs text-[#6A7678] bg-[#FBFBFB] px-2 py-0.5 rounded border border-[#262626]/20">
                      ({item.latitude.toFixed(5)}, {item.longitude.toFixed(5)})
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
                        Kebutuhan Logistik Penjemputan RT:
                      </span>
                      <strong className="font-black">
                        {item.publicLogisticsLabel}
                      </strong>
                    </div>
                  </div>
                </div>

                <div
                  className="flex flex-row lg:flex-col items-center lg:items-end justify-between w-full lg:w-auto gap-4 border-t lg:border-t-0 pt-4 lg:pt-0 border-[#E4E4E7]"
                  onClick={(e) => e.stopPropagation()}
                >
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
