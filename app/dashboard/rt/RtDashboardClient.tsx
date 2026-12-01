// app/dashboard/rt/RtDashboardClient.tsx
"use client";

import React, { useCallback, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { StaffSessionPayload } from "@/lib/auth-security";
import type { SanitizedRtHouseholdItem } from "@/lib/prisma";
import { SikawalLogo } from "@/components/ui/SikawalLogo";

const RtInteractiveMap = dynamic(
  () => import("@/components/rt/RtInteractiveMap"),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-[360px] sm:h-[420px] lg:h-[520px] rounded-[20px] border border-[#E4E2F2] bg-[#F1EEFF] flex flex-col items-center justify-center gap-2 p-6 text-center">
        <span className="text-[18px] font-bold text-[#4330AB]">
          Memuat Peta Jalan Wilayah RT...
        </span>
        <span className="text-[15px] text-[#474553]">
          Menyiapkan penanda rumah OpenStreetMap
        </span>
      </div>
    ),
  }
);

type MapQuickFilter =
  | "ALL"
  | "HIGH"
  | "MOBILITY_GEAR"
  | "NEEDS_CALIBRATION";

interface PendingPinMove {
  id: string;
  familyCode: string;
  streetAddress: string;
  lat: number;
  lng: number;
}

interface RtDashboardClientProps {
  official: StaffSessionPayload;
  initialHouseholds: SanitizedRtHouseholdItem[];
}

function MaterialIcon({
  name,
  className = "",
}: {
  name: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block align-middle leading-none select-none ${className}`}
      style={{
        fontFamily: '"Material Symbols Outlined"',
        fontWeight: 400,
        fontStyle: "normal",
        fontFeatureSettings: '"liga"',
      }}
    >
      {name}
    </span>
  );
}

function getRiskBadgeConfig(riskLevel: "Tinggi" | "Sedang" | "Aman") {
  if (riskLevel === "Tinggi") {
    return {
      label: "Prioritas Tinggi",
      icon: "warning",
      badgeClass: "bg-[#FEE2E2] text-[#991B1B] border-[#DC2626]",
    };
  }
  if (riskLevel === "Sedang") {
    return {
      label: "Waspada",
      icon: "info",
      badgeClass: "bg-[#FEF3C7] text-[#92400E] border-[#D97706]",
    };
  }
  return {
    label: "Sudah Aman",
    icon: "check_circle",
    badgeClass: "bg-[#ECF7EE] text-[#166534] border-[#166534]",
  };
}

function isEstimatedCoordinate(item: SanitizedRtHouseholdItem): boolean {
  // Titik fallback deterministik biasanya berada sangat dekat pusat RT atau belum pernah dikalibrasi manual
  const nearFallbackCenter =
    Math.abs(item.latitude - -7.3135) < 0.00055 &&
    Math.abs(item.longitude - 112.7285) < 0.00055;
  return nearFallbackCenter || item.riskLevel === "Tinggi";
}

export function RtDashboardClient({
  official,
  initialHouseholds,
}: RtDashboardClientProps) {
  const router = useRouter();
  const mapSectionRef = useRef<HTMLElement | null>(null);

  const [households, setHouseholds] =
    useState<SanitizedRtHouseholdItem[]>(initialHouseholds);
  const [quickFilter, setQuickFilter] = useState<MapQuickFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedHouseholdId, setSelectedHouseholdId] = useState<string | null>(
    initialHouseholds[0]?.id || null
  );
  const [focusNonce, setFocusNonce] = useState(0);

  // Daftar ID rumah yang masih berstatus Perkiraan RT (bisa dikalibrasi dengan geser pin)
  const [calibratedIds, setCalibratedIds] = useState<Set<string>>(new Set());
  const [pendingMove, setPendingMove] = useState<PendingPinMove | null>(null);
  const [savingPin, setSavingPin] = useState(false);

  // WhatsApp Kelurahan & feedback status
  const [generatingWaLink, setGeneratingWaLink] = useState(false);
  const [generatedReportUrl, setGeneratedReportUrl] = useState<string | null>(
    null
  );
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const estimatedIds = useMemo(() => {
    const set = new Set<string>();
    for (const h of households) {
      if (!calibratedIds.has(h.id) && isEstimatedCoordinate(h)) {
        set.add(h.id);
      }
    }
    return set;
  }, [households, calibratedIds]);

  const stats = useMemo(() => {
    return {
      total: households.length,
      tinggi: households.filter((h) => h.riskLevel === "Tinggi").length,
      sedang: households.filter((h) => h.riskLevel === "Sedang").length,
      aman: households.filter((h) => h.riskLevel === "Aman").length,
    };
  }, [households]);

  // Selalu terurut dari skor bahaya tertinggi -> terendah
  const filteredHouseholds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...households]
      .filter((h) => {
        if (quickFilter === "HIGH" && h.riskLevel !== "Tinggi") return false;
        if (
          quickFilter === "MOBILITY_GEAR" &&
          !/kursi roda|tandu|ramp/i.test(
            `${h.publicLogisticsLabel} ${h.vulnerabilityType}`
          )
        ) {
          return false;
        }
        if (quickFilter === "NEEDS_CALIBRATION" && !estimatedIds.has(h.id)) {
          return false;
        }
        if (q) {
          const hay =
            `${h.streetAddress} ${h.familyCode} ${h.publicLogisticsLabel}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.latestScore - a.latestScore);
  }, [households, quickFilter, searchQuery, estimatedIds]);

  const handleLogout = async () => {
    setLoggingOut(true);
    await fetch("/api/auth/staff-logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const handlePinDragged = useCallback(
    (householdId: string, newLat: number, newLng: number) => {
      const target = households.find((h) => h.id === householdId);
      if (!target) return;
      setPendingMove({
        id: householdId,
        familyCode: target.familyCode,
        streetAddress: target.streetAddress,
        lat: Number(newLat.toFixed(6)),
        lng: Number(newLng.toFixed(6)),
      });
    },
    [households]
  );

  const handleConfirmSavePin = async () => {
    if (!pendingMove) return;
    setSavingPin(true);
    setStatusNotice(null);

    try {
      const res = await fetch(`/api/rt/households/${pendingMove.id}/location`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          latitude: pendingMove.lat,
          longitude: pendingMove.lng,
        }),
      });
      const data = await res.json();

      if (res.ok && data.household) {
        setHouseholds((prev) =>
          prev.map((h) => (h.id === pendingMove.id ? data.household : h))
        );
        setCalibratedIds((prev) => new Set(prev).add(pendingMove.id));
        setStatusNotice(
          `Titik rumah ${pendingMove.familyCode} (${pendingMove.streetAddress}) berhasil disimpan.`
        );
        setPendingMove(null);
      } else {
        setStatusNotice(
          data.error || "Gagal menyimpan titik lokasi rumah ke server."
        );
      }
    } catch {
      setStatusNotice("Kendala koneksi saat menyimpan titik lokasi rumah.");
    } finally {
      setSavingPin(false);
    }
  };

  const handleFocusOnMap = (householdId: string) => {
    setSelectedHouseholdId(householdId);
    setFocusNonce((n) => n + 1);
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      mapSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  };

  const handleSendKelurahanWhatsApp = async () => {
    setGeneratingWaLink(true);
    setStatusNotice(null);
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
        setStatusNotice(
          data.error || "Gagal membuat tautan laporan Kelurahan."
        );
      }
    } catch {
      setStatusNotice("Kendala jaringan saat membuat tautan laporan Kelurahan.");
    } finally {
      setGeneratingWaLink(false);
    }
  };

  return (
    <div
      className="min-h-screen text-[#1C1A27] text-[17px] leading-[1.55] pb-16"
      style={{
        fontFamily: 'var(--font-atkinson), system-ui, sans-serif',
        background: "linear-gradient(#ECE8FF 0%, #FBFBFB 240px, #FBFBFB 100%)",
      }}
    >
      {/* 1. Header Wilayah & Aksi Cepat */}
      <header className="sticky top-0 z-40 bg-[#FBFBFB] border-b border-[#E4E2F2]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center shrink-0 rounded-xl focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
            >
              <span className="sm:hidden">
                <SikawalLogo variant="compact" />
              </span>
              <span className="hidden sm:inline-flex">
                <SikawalLogo variant="horizontal" showSubtitle={false} />
              </span>
            </Link>
            <span
              className="hidden sm:block h-7 w-px bg-[#E4E2F2]"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-[16px] sm:text-[18px] font-bold text-[#1C1A27] truncate leading-tight">
                {official.name}
              </p>
              <span className="inline-block font-mono text-[13px] font-bold text-[#4330AB]">
                {official.areaCode} &bull; Dasbor Pengurus RT
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={handleSendKelurahanWhatsApp}
              disabled={generatingWaLink}
              className="flex-1 sm:flex-none min-h-[48px] px-5 rounded-full bg-[#166534] hover:bg-[#14532d] disabled:opacity-60 text-white font-bold text-[15px] sm:text-[16px] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
            >
              <MaterialIcon name="send" className="text-[20px]" />
              <span>
                {generatingWaLink
                  ? "Menyiapkan..."
                  : "Kirim Laporan Kelurahan (WhatsApp)"}
              </span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="min-h-[48px] px-4 rounded-full border border-[#E4E2F2] bg-white hover:border-[#DC2626] hover:text-[#DC2626] text-[#474553] font-bold text-[15px] transition-colors cursor-pointer shrink-0 focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
            >
              {loggingOut ? "Keluar..." : "Keluar"}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* Banner Tautan Laporan Kelurahan 7 Hari */}
        {generatedReportUrl && (
          <div
            role="status"
            className="p-4 sm:p-5 rounded-[20px] border-2 border-[#166534] bg-[#ECF7EE] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="min-w-0">
              <strong className="block text-[17px] font-bold text-[#166534]">
                Tautan Laporan Kelurahan (Berlaku 7 Hari) Siap Dikirim!
              </strong>
              <p className="text-[15px] text-[#1C1A27] break-all mt-0.5">
                {generatedReportUrl}
              </p>
            </div>
            <Link
              href={generatedReportUrl}
              target="_blank"
              className="min-h-[48px] px-5 rounded-full bg-[#4330AB] hover:bg-[#312C68] text-white font-bold text-[15px] inline-flex items-center justify-center gap-2 shrink-0"
            >
              <span>Buka Laporan</span>
              <MaterialIcon name="open_in_new" className="text-[18px]" />
            </Link>
          </div>
        )}

        {statusNotice && (
          <div
            role="status"
            aria-live="polite"
            className="p-4 rounded-[16px] bg-white border border-[#4330AB] text-[#1C1A27] text-[16px] font-bold flex items-center gap-2.5"
          >
            <MaterialIcon
              name="check_circle"
              className="text-[22px] text-[#166534] shrink-0"
            />
            <span>{statusNotice}</span>
          </div>
        )}

        {/* 2. 4 Kartu Ringkasan KPI RT (2x2 di HP / 4 Kolom di Desktop) */}
        <section aria-label="Ringkasan Kesiapsiagaan RT">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            <div className="bg-white rounded-[20px] border border-[#E4E2F2] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 text-[#474553]">
                <span className="text-[14px] sm:text-[15px] font-bold">
                  Total Rumah Terdata
                </span>
                <MaterialIcon name="home" className="text-[22px] text-[#4330AB]" />
              </div>
              <p className="text-[34px] sm:text-[40px] font-extrabold text-[#4330AB] leading-tight mt-1 tabular-nums">
                {stats.total}
              </p>
            </div>

            <div className="bg-white rounded-[20px] border border-[#E4E2F2] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 text-[#991B1B]">
                <span className="text-[14px] sm:text-[15px] font-bold">
                  Prioritas Tinggi
                </span>
                <MaterialIcon
                  name="warning"
                  className="text-[22px] text-[#DC2626]"
                />
              </div>
              <p className="text-[34px] sm:text-[40px] font-extrabold text-[#DC2626] leading-tight mt-1 tabular-nums">
                {stats.tinggi}
              </p>
            </div>

            <div className="bg-white rounded-[20px] border border-[#E4E2F2] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 text-[#92400E]">
                <span className="text-[14px] sm:text-[15px] font-bold">
                  Waspada
                </span>
                <MaterialIcon
                  name="info"
                  className="text-[22px] text-[#D97706]"
                />
              </div>
              <p className="text-[34px] sm:text-[40px] font-extrabold text-[#B45309] leading-tight mt-1 tabular-nums">
                {stats.sedang}
              </p>
            </div>

            <div className="bg-white rounded-[20px] border border-[#E4E2F2] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 text-[#166534]">
                <span className="text-[14px] sm:text-[15px] font-bold">
                  Sudah Dirapikan
                </span>
                <MaterialIcon
                  name="check_circle"
                  className="text-[22px] text-[#166534]"
                />
              </div>
              <p className="text-[34px] sm:text-[40px] font-extrabold text-[#166534] leading-tight mt-1 tabular-nums">
                {stats.aman}
              </p>
            </div>
          </div>
        </section>

        {/* Grid Responsif: 1 Kolom di HP (Peta atas -> Daftar bawah tanpa nested scroll), 2 Kolom di Desktop */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* 3. Peta Interaktif Marking Alamat Jalan (Leaflet + OSM) */}
          <section
            ref={mapSectionRef}
            aria-labelledby="peta-rt-heading"
            className="lg:col-span-7 lg:sticky lg:top-[92px] bg-white rounded-[24px] border border-[#E4E2F2] p-4 sm:p-6 shadow-[0_16px_36px_rgba(60,40,160,0.06)] space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1
                  id="peta-rt-heading"
                  className="text-[20px] sm:text-[22px] font-bold text-[#1C1A27]"
                >
                  Peta Marking Alamat Jalan RT
                </h1>
                <p className="text-[15px] text-[#474553]">
                  Ketuk pin untuk melihat logistik, atau geser pin ke lokasi
                  gang yang paling tepat.
                </p>
              </div>
            </div>

            {/* Bar Filter Cepat Pill */}
            <div
              role="group"
              aria-label="Filter cepat peta RT"
              className="flex flex-wrap gap-2"
            >
              {(
                [
                  { id: "ALL", label: "Semua" },
                  { id: "HIGH", label: "Prioritas Merah" },
                  { id: "MOBILITY_GEAR", label: "Butuh Kursi Roda / Tandu" },
                  { id: "NEEDS_CALIBRATION", label: "Perlu Kalibrasi Pin" },
                ] as const
              ).map((tab) => {
                const active = quickFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setQuickFilter(tab.id)}
                    className={`min-h-[44px] px-4 rounded-full font-bold text-[14px] sm:text-[15px] border transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px] ${
                      active
                        ? "bg-[#4330AB] text-white border-[#4330AB]"
                        : "bg-[#FBFBFB] text-[#1C1A27] border-[#E4E2F2] hover:border-[#4330AB]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Konfirmasi Geser Pin ("Simpan Titik Rumah") */}
            {pendingMove && (
              <div
                role="region"
                aria-label="Konfirmasi titik rumah baru"
                className="p-4 rounded-[18px] bg-[#F1EEFF] border-2 border-[#4330AB] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-bold text-[16px] text-[#1C1A27]">
                    Titik baru untuk {pendingMove.familyCode}
                  </p>
                  <p className="text-[14px] text-[#474553] truncate">
                    {pendingMove.streetAddress} ({pendingMove.lat},{" "}
                    {pendingMove.lng})
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPendingMove(null)}
                    className="h-12 px-4 rounded-full border border-[#4330AB] bg-white text-[#4330AB] font-bold text-[15px] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={savingPin}
                    onClick={handleConfirmSavePin}
                    className="h-12 px-5 rounded-full bg-[#A21CAD] hover:bg-[#7E008A] text-white font-bold text-[15px] cursor-pointer"
                  >
                    {savingPin ? "Menyimpan..." : "Simpan Titik Rumah"}
                  </button>
                </div>
              </div>
            )}

            {/* Leaflet Map (Client-Side Only) */}
            <RtInteractiveMap
              households={filteredHouseholds}
              selectedHouseholdId={selectedHouseholdId}
              focusNonce={focusNonce}
              estimatedIds={estimatedIds}
              pendingMove={
                pendingMove
                  ? {
                      id: pendingMove.id,
                      lat: pendingMove.lat,
                      lng: pendingMove.lng,
                    }
                  : null
              }
              onSelectHousehold={setSelectedHouseholdId}
              onPinDragged={handlePinDragged}
            />

            {/* Legenda Ringkas Peta */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[14px] text-[#474553] font-semibold">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-full bg-[#DC2626]" />
                Merah: Tinggi
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-full bg-[#D97706]" />
                Oranye: Sedang
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-full bg-[#166534]" />
                Hijau: Aman
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-full bg-[#FEF3C7] border border-[#D97706] text-[#92400E] text-[10px] font-black inline-flex items-center justify-center">
                  ?
                </span>
                Perkiraan RT
              </span>
            </div>
          </section>

          {/* 4. Daftar Prioritas Evakuasi (Sinkron 2 Arah dengan Peta, Tanpa Nested Scroll) */}
          <section
            aria-labelledby="daftar-prioritas-heading"
            className="lg:col-span-5 space-y-4"
          >
            {/* Banner Privasi */}
            <div className="p-3.5 rounded-[16px] bg-[#ECF7EE] border border-[#B7E0C0] text-[#166534] text-[14px] sm:text-[15px] font-bold flex items-start gap-2.5">
              <MaterialIcon
                name="verified_user"
                className="text-[20px] shrink-0 mt-0.5"
              />
              <span>
                Demi privasi warga, hanya alamat jalan dan kebutuhan logistik
                evakuasi yang ditampilkan.
              </span>
            </div>

            {/* Header & Pencarian Singkat */}
            <div className="bg-white rounded-[24px] border border-[#E4E2F2] p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="daftar-prioritas-heading"
                  className="text-[20px] font-bold text-[#1C1A27]"
                >
                  Daftar Prioritas Evakuasi
                </h2>
                <span className="px-3 py-1 rounded-full bg-[#F1EEFF] text-[#4330AB] text-[14px] font-bold">
                  {filteredHouseholds.length} rumah
                </span>
              </div>

              <div className="relative">
                <label htmlFor="rt-search-input" className="sr-only">
                  Cari berdasarkan nama jalan, gang, atau Kode Rumah
                </label>
                <MaterialIcon
                  name="search"
                  className="text-[22px] text-[#474553] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                />
                <input
                  id="rt-search-input"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama jalan/gang atau Kode Rumah..."
                  className="w-full h-12 pl-11 pr-4 rounded-full border border-[#C9C4D5] bg-[#FBFBFB] text-[16px] text-[#1C1A27] placeholder:text-[#6A6778] focus:bg-white focus:border-[#4330AB] focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                />
              </div>
            </div>

            {/* Daftar Kartu Rumah (Urutan Skor Tertinggi di Atas) */}
            {filteredHouseholds.length === 0 ? (
              <div className="bg-white rounded-[20px] border border-[#E4E2F2] p-6 text-center text-[#474553]">
                Tidak ada rumah yang cocok dengan filter atau pencarian ini.
              </div>
            ) : (
              <div className="space-y-3.5">
                {filteredHouseholds.map((item) => {
                  const badge = getRiskBadgeConfig(item.riskLevel);
                  const isSelected = selectedHouseholdId === item.id;
                  const isEstimated = estimatedIds.has(item.id);

                  return (
                    <article
                      key={item.id}
                      className={`bg-white rounded-[20px] border-2 p-4 sm:p-5 space-y-3 transition-colors ${
                        isSelected
                          ? "border-[#4330AB] bg-[#F1EEFF]/35"
                          : "border-[#E4E2F2]"
                      }`}
                    >
                      {/* Baris Atas: Badge Status Risiko (Warna + Ikon + Skor) & Kode Rumah */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[14px] font-bold ${badge.badgeClass}`}
                        >
                          <MaterialIcon
                            name={badge.icon}
                            className="text-[18px]"
                          />
                          <span>
                            {badge.label} &bull; {item.latestScore}
                          </span>
                        </span>

                        <div className="flex items-center gap-1.5">
                          {isEstimated && (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#D97706] text-[12px] font-bold">
                              Perkiraan RT
                            </span>
                          )}
                          <span className="font-mono text-[14px] font-bold text-[#4330AB] bg-[#F1EEFF] px-2.5 py-0.5 rounded-full">
                            {item.familyCode}
                          </span>
                        </div>
                      </div>

                      {/* Alamat Jalan / Gang (Paling Menonjol) */}
                      <div>
                        <h3 className="text-[19px] font-bold text-[#1C1A27] leading-snug">
                          {item.streetAddress}
                        </h3>
                      </div>

                      {/* Instruksi Logistik Publik */}
                      <div className="p-3 rounded-[14px] bg-[#FBFBFB] border border-[#E4E2F2] text-[15px] font-bold text-[#1C1A27] flex items-start gap-2">
                        <MaterialIcon
                          name="medical_services"
                          className="text-[20px] text-[#4330AB] shrink-0 mt-0.5"
                        />
                        <span>{item.publicLogisticsLabel}</span>
                      </div>

                      {/* Tombol Lihat di Peta (Fly-to + Buka Popup) */}
                      <button
                        type="button"
                        onClick={() => handleFocusOnMap(item.id)}
                        className="w-full h-12 px-4 rounded-full border-2 border-[#4330AB] bg-white hover:bg-[#4330AB] text-[#4330AB] hover:text-white font-bold text-[16px] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                      >
                        <MaterialIcon name="location_on" className="text-[20px]" />
                        <span>Lihat di Peta</span>
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
