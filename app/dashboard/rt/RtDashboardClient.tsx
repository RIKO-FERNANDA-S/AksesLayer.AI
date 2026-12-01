// app/dashboard/rt/RtDashboardClient.tsx
"use client";

import React, { useCallback, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { StaffSessionPayload } from "@/lib/auth-security";
import type { SanitizedRtHouseholdItem } from "@/lib/prisma";
import {
  DashboardLayout,
  type DashboardNavItem,
} from "@/components/dashboard/DashboardLayout";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { StatCard } from "@/components/dashboard/StatCard";
import { DashboardWidget } from "@/components/dashboard/DashboardWidget";
import { MaterialIcon } from "@/components/dashboard/MaterialIcon";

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

type MapQuickFilter = "ALL" | "HIGH" | "MOBILITY_GEAR" | "NEEDS_CALIBRATION";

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
  const mapSectionRef = useRef<HTMLDivElement | null>(null);

  const [households, setHouseholds] =
    useState<SanitizedRtHouseholdItem[]>(initialHouseholds);
  const [quickFilter, setQuickFilter] = useState<MapQuickFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeNav, setActiveNav] = useState("ringkasan-rt");
  const [selectedHouseholdId, setSelectedHouseholdId] = useState<string | null>(
    initialHouseholds[0]?.id || null
  );
  const [focusNonce, setFocusNonce] = useState(0);

  const [calibratedIds, setCalibratedIds] = useState<Set<string>>(new Set());
  const [pendingMove, setPendingMove] = useState<PendingPinMove | null>(null);
  const [savingPin, setSavingPin] = useState(false);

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
    const total = households.length;
    const tinggi = households.filter((h) => h.riskLevel === "Tinggi").length;
    const sedang = households.filter((h) => h.riskLevel === "Sedang").length;
    const aman = households.filter((h) => h.riskLevel === "Aman").length;
    const butuhKursiRoda = households.filter((h) =>
      /kursi roda|ramp/i.test(`${h.publicLogisticsLabel} ${h.vulnerabilityType}`)
    ).length;
    const butuhTandu = households.filter((h) =>
      /tandu|bedridden/i.test(`${h.publicLogisticsLabel} ${h.vulnerabilityType}`)
    ).length;
    return {
      total,
      tinggi,
      sedang,
      aman,
      butuhKursiRoda,
      butuhTandu,
      perluKalibrasi: estimatedIds.size,
    };
  }, [households, estimatedIds]);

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
    mapSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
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

  const scrollTo = (id: string) => {
    setActiveNav(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  const navItems: DashboardNavItem[] = [
    {
      id: "ringkasan-rt",
      label: "Ringkasan RT",
      icon: "dashboard",
      active: activeNav === "ringkasan-rt",
      onClick: () => scrollTo("ringkasan-rt"),
    },
    {
      id: "peta-rt",
      label: "Peta Marking Jalan",
      icon: "map",
      active: activeNav === "peta-rt",
      onClick: () => scrollTo("peta-rt"),
    },
    {
      id: "daftar-prioritas",
      label: "Daftar Prioritas",
      icon: "format_list_numbered",
      active: activeNav === "daftar-prioritas",
      onClick: () => scrollTo("daftar-prioritas"),
    },
    {
      id: "kirim-kelurahan",
      label: "Laporan Kelurahan",
      icon: "send",
      onClick: handleSendKelurahanWhatsApp,
    },
  ];

  const totalDenominator = Math.max(stats.total, 1);

  return (
    <DashboardLayout
      navItems={navItems}
      userName={official.name}
      userRoleLabel={`Pengurus RT • ${official.areaCode}`}
      userInitials="RT"
      searchPlaceholder="Cari alamat jalan/gang atau Kode Rumah..."
      searchValue={searchQuery}
      onSearchChange={setSearchQuery}
      onLogout={handleLogout}
      loggingOut={loggingOut}
      statusPill={
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#ECF7EE] border border-[#B7E0C0] text-[#166534] text-[14px] font-bold">
          <MaterialIcon name="verified_user" className="text-[18px]" />
          Privasi Warga Aktif
        </span>
      }
    >
      {/* 1. Header Konten Utama */}
      <div id="ringkasan-rt">
        <DashboardHeader
          title={`Dashboard Wilayah ${official.areaCode}`}
          description={`${official.name} — Peta kesiapsiagaan gang dan antrean evakuasi warga rentan.`}
          action={
            <button
              type="button"
              onClick={handleSendKelurahanWhatsApp}
              disabled={generatingWaLink}
              className="min-h-[48px] px-5 rounded-full bg-[#166534] hover:bg-[#14532d] disabled:opacity-60 text-white font-bold text-[15px] sm:text-[16px] inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <MaterialIcon name="send" className="text-[20px]" />
              <span>
                {generatingWaLink
                  ? "Menyiapkan..."
                  : "Kirim Laporan Kelurahan (WhatsApp)"}
              </span>
            </button>
          }
        />
      </div>

      {/* Notifikasi Tautan Laporan Kelurahan 7 Hari */}
      {generatedReportUrl && (
        <div
          role="status"
          className="p-4 sm:p-5 rounded-[20px] border-2 border-[#166534] bg-[#ECF7EE] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="min-w-0">
            <strong className="block text-[16px] font-bold text-[#166534]">
              Tautan Laporan Kelurahan (Berlaku 7 Hari) Siap Dikirim!
            </strong>
            <p className="text-[14px] text-[#1C1A27] break-all mt-0.5">
              {generatedReportUrl}
            </p>
          </div>
          <Link
            href={generatedReportUrl}
            target="_blank"
            className="min-h-[44px] px-5 rounded-full bg-[#4330AB] hover:bg-[#312C68] text-white font-bold text-[14px] inline-flex items-center justify-center gap-1.5 shrink-0"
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
          className="p-4 rounded-[16px] bg-white border border-[#4330AB] text-[#1C1A27] text-[15px] font-bold flex items-center gap-2.5"
        >
          <MaterialIcon
            name="check_circle"
            className="text-[22px] text-[#166534] shrink-0"
          />
          <span>{statusNotice}</span>
        </div>
      )}

      {/* 2. 4 Kartu Statistik Horizontal */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Total Rumah Terdata"
          value={stats.total}
          unit="rumah"
          hint={official.areaCode}
          icon="home"
          tone="primary"
        />
        <StatCard
          label="Prioritas Tinggi"
          value={stats.tinggi}
          unit="rumah"
          hint="Butuh penanganan segera"
          icon="warning"
          tone="danger"
        />
        <StatCard
          label="Waspada"
          value={stats.sedang}
          unit="rumah"
          hint="Risiko sedang"
          icon="info"
          tone="warning"
        />
        <StatCard
          label="Sudah Dirapikan"
          value={stats.aman}
          unit="rumah"
          hint="Skor risiko rendah"
          icon="check_circle"
          tone="safe"
        />
      </div>

      {/* 3. Area Widget Tengah (Grid 12 Kolom: Peta Besar + Aksi Cepat Logistik) */}
      <div
        id="peta-rt"
        ref={mapSectionRef}
        className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start"
      >
        <DashboardWidget
          title="Peta Interaktif Marking Alamat Jalan"
          subtitle="Ketuk pin untuk melihat kebutuhan logistik, atau geser pin ke lokasi fisik rumah yang tepat."
          icon="map"
          className="xl:col-span-8"
        >
          <div className="space-y-4">
            {/* Bar Filter Cepat */}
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
                    className={`min-h-[44px] px-4 rounded-full font-bold text-[14px] border transition-colors cursor-pointer ${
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

            {/* Konfirmasi Geser Pin */}
            {pendingMove && (
              <div
                role="region"
                aria-label="Konfirmasi titik rumah baru"
                className="p-4 rounded-[16px] bg-[#F1EEFF] border-2 border-[#4330AB] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-bold text-[15px] text-[#1C1A27]">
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
                    className="h-11 px-4 rounded-full border border-[#4330AB] bg-white text-[#4330AB] font-bold text-[14px] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={savingPin}
                    onClick={handleConfirmSavePin}
                    className="h-11 px-5 rounded-full bg-[#A21CAD] hover:bg-[#7E008A] text-white font-bold text-[14px] cursor-pointer"
                  >
                    {savingPin ? "Menyimpan..." : "Simpan Titik Rumah"}
                  </button>
                </div>
              </div>
            )}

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
          </div>
        </DashboardWidget>

        {/* Widget Kanan Tengah: Ringkasan Kebutuhan Alat & Aksi Cepat RT */}
        <DashboardWidget
          title="Ringkasan Logistik RT"
          subtitle="Kebutuhan peralatan lapangan berdasarkan data rumah terverifikasi."
          icon="medical_services"
          className="xl:col-span-4"
        >
          <div className="space-y-3">
            <div className="p-3.5 rounded-[14px] bg-[#FBFBFB] border border-[#E4E2F2] flex items-center justify-between gap-2">
              <span className="text-[15px] font-bold text-[#1C1A27]">
                Kursi Roda / Papan Ramp
              </span>
              <span className="px-3 py-1 rounded-full bg-[#F1EEFF] text-[#4330AB] font-bold text-[14px] tabular-nums">
                {stats.butuhKursiRoda} rumah
              </span>
            </div>

            <div className="p-3.5 rounded-[14px] bg-[#FBFBFB] border border-[#E4E2F2] flex items-center justify-between gap-2">
              <span className="text-[15px] font-bold text-[#1C1A27]">
                Tandu Evakuasi
              </span>
              <span className="px-3 py-1 rounded-full bg-[#FEE2E2] text-[#991B1B] font-bold text-[14px] tabular-nums">
                {stats.butuhTandu} rumah
              </span>
            </div>

            <div className="p-3.5 rounded-[14px] bg-[#FBFBFB] border border-[#E4E2F2] flex items-center justify-between gap-2">
              <span className="text-[15px] font-bold text-[#1C1A27]">
                Pin Perlu Kalibrasi
              </span>
              <span className="px-3 py-1 rounded-full bg-[#FEF3C7] text-[#92400E] font-bold text-[14px] tabular-nums">
                {stats.perluKalibrasi} titik
              </span>
            </div>

            <div className="pt-2 space-y-2">
              <button
                type="button"
                onClick={() => setQuickFilter("NEEDS_CALIBRATION")}
                className="w-full min-h-[48px] px-4 rounded-full border-2 border-[#4330AB] bg-white hover:bg-[#F1EEFF] text-[#4330AB] font-bold text-[15px] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <MaterialIcon name="my_location" className="text-[20px]" />
                <span>Tampilkan Pin Perkiraan RT</span>
              </button>
            </div>

            <div className="p-3.5 rounded-[14px] bg-[#ECF7EE] border border-[#B7E0C0] text-[#166534] text-[14px] font-bold flex items-start gap-2">
              <MaterialIcon
                name="verified_user"
                className="text-[18px] shrink-0 mt-0.5"
              />
              <span>
                Demi privasi warga, hanya alamat jalan dan kebutuhan logistik
                evakuasi yang ditampilkan.
              </span>
            </div>
          </div>
        </DashboardWidget>
      </div>

      {/* 4. Area Bawah Dashboard: Daftar Prioritas Evakuasi + Distribusi Kesiapsiagaan */}
      <div
        id="daftar-prioritas"
        className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start"
      >
        <DashboardWidget
          title="Daftar Prioritas Evakuasi"
          subtitle="Diurutkan otomatis dari skor bahaya tertinggi. Sinkron dua arah dengan peta."
          icon="format_list_numbered"
          headerAction={
            <span className="px-3 py-1 rounded-full bg-[#F1EEFF] text-[#4330AB] text-[14px] font-bold">
              {filteredHouseholds.length} rumah
            </span>
          }
          className="xl:col-span-8"
        >
          {filteredHouseholds.length === 0 ? (
            <div className="rounded-[16px] border border-dashed border-[#C9C4D5] bg-[#FBFBFB] p-6 text-center text-[#474553]">
              Tidak ada rumah yang cocok dengan filter atau pencarian saat ini.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredHouseholds.map((item) => {
                const badge = getRiskBadgeConfig(item.riskLevel);
                const isSelected = selectedHouseholdId === item.id;
                const isEstimated = estimatedIds.has(item.id);

                return (
                  <article
                    key={item.id}
                    className={`rounded-[16px] border-2 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                      isSelected
                        ? "border-[#4330AB] bg-[#F1EEFF]/35"
                        : "border-[#E4E2F2] bg-[#FBFBFB]"
                    }`}
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[13px] font-bold ${badge.badgeClass}`}
                        >
                          <MaterialIcon
                            name={badge.icon}
                            className="text-[16px]"
                          />
                          <span>
                            {badge.label} &bull; {item.latestScore}
                          </span>
                        </span>
                        <span className="font-mono text-[13px] font-bold text-[#4330AB] bg-[#F1EEFF] px-2.5 py-0.5 rounded-full">
                          {item.familyCode}
                        </span>
                        {isEstimated && (
                          <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#D97706] text-[12px] font-bold">
                            Perkiraan RT
                          </span>
                        )}
                      </div>

                      <h3 className="text-[18px] font-bold text-[#1C1A27]">
                        {item.streetAddress}
                      </h3>

                      <p className="text-[14px] font-semibold text-[#474553] flex items-center gap-1.5">
                        <MaterialIcon
                          name="medical_services"
                          className="text-[17px] text-[#4330AB] shrink-0"
                        />
                        <span>{item.publicLogisticsLabel}</span>
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleFocusOnMap(item.id)}
                      className="min-h-[44px] px-4 rounded-full border-2 border-[#4330AB] bg-white hover:bg-[#4330AB] text-[#4330AB] hover:text-white font-bold text-[14px] inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                    >
                      <MaterialIcon name="location_on" className="text-[18px]" />
                      <span>Lihat di Peta</span>
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </DashboardWidget>

        <DashboardWidget
          title="Komposisi Kesiapsiagaan RT"
          subtitle="Proporsi tingkat risiko rumah rentan di wilayah aktif."
          icon="analytics"
          className="xl:col-span-4"
        >
          <div className="space-y-4">
            {[
              {
                label: "Prioritas Tinggi (Merah)",
                count: stats.tinggi,
                bar: "bg-[#DC2626]",
              },
              {
                label: "Waspada (Oranye)",
                count: stats.sedang,
                bar: "bg-[#D97706]",
              },
              {
                label: "Sudah Dirapikan (Hijau)",
                count: stats.aman,
                bar: "bg-[#166534]",
              },
            ].map((row) => {
              const pct = Math.round((row.count / totalDenominator) * 100);
              return (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-[14px] font-bold">
                    <span className="text-[#1C1A27]">{row.label}</span>
                    <span className="text-[#474553] tabular-nums">
                      {row.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-3 rounded-full bg-[#EBE5F8] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${row.bar}`}
                      style={{ width: `${Math.max(pct, row.count > 0 ? 8 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </DashboardWidget>
      </div>
    </DashboardLayout>
  );
}
