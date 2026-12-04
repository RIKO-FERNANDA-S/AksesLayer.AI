// app/dashboard/rt/RtDashboardClient.tsx
"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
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
import { AccessibilityBar } from "@/components/warga/AccessibilityBar";
import { OfflineStatusBanner } from "@/components/pwa/OfflineStatusBanner";
import {
  useEmergency,
  type CitizenCheckinStatus,
} from "@/contexts/EmergencyContext";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { getDisabilityProfileMeta } from "@/lib/disability-profile";
import { showSystemEmergencyNotification } from "@/lib/notifications";
import { clearLocalSession, saveLocalSession } from "@/lib/local-session";
import { speakText } from "@/lib/speech";

const RT_HOUSEHOLDS_CACHE_KEY = "sikawal_rt_households_cache_v1";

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

export type RtSection = "overview" | "peta" | "prioritas" | "laporan";

type MapQuickFilter = "ALL" | "HIGH" | "MOBILITY_GEAR" | "NEEDS_CALIBRATION";

interface PendingPinMove {
  id: string;
  familyCode: string;
  streetAddress: string;
  lat: number;
  lng: number;
}

interface RtDashboardClientProps {
  section?: RtSection;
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

function getCheckinBadgeConfig(status: CitizenCheckinStatus) {
  if (status === "BUTUH_BANTUAN") {
    return {
      label: "BUTUH BANTUAN",
      icon: "sos",
      badgeClass: "bg-[#DC2626] text-white border-[#991B1B]",
    };
  }
  if (status === "AMAN") {
    return {
      label: "AMAN",
      icon: "check_circle",
      badgeClass: "bg-[#ECF7EE] text-[#166534] border-[#166534]",
    };
  }
  return {
    label: "BELUM LAPOR",
    icon: "schedule",
    badgeClass: "bg-[#FEF3C7] text-[#92400E] border-[#D97706]",
  };
}

function getPublicDispatchNoteForHousehold(item: SanitizedRtHouseholdItem): string {
  const meta = getDisabilityProfileMeta(item.vulnerabilityType);
  const helperNote =
    item.companionCount <= 0
      ? "Penghuni sendiri di rumah; prioritaskan penjemputan."
      : item.companionCount === 1
      ? "Hanya 1 pendamping di rumah."
      : "Tersedia 2+ pendamping di rumah.";
  return `${meta.volunteerDispatchNote} (${helperNote})`;
}

const EMPTY_RT_CACHE: SanitizedRtHouseholdItem[] = [];
let lastRtCacheRaw: string | null = null;
let lastRtCacheParsed: SanitizedRtHouseholdItem[] = EMPTY_RT_CACHE;

function getRtCacheSnapshot(): SanitizedRtHouseholdItem[] {
  if (typeof window === "undefined") return EMPTY_RT_CACHE;
  try {
    const raw = window.localStorage.getItem(RT_HOUSEHOLDS_CACHE_KEY);
    if (!raw) return EMPTY_RT_CACHE;
    if (raw === lastRtCacheRaw) return lastRtCacheParsed;
    const parsed = JSON.parse(raw);
    lastRtCacheRaw = raw;
    lastRtCacheParsed = Array.isArray(parsed) ? parsed : EMPTY_RT_CACHE;
    return lastRtCacheParsed;
  } catch {
    return EMPTY_RT_CACHE;
  }
}

function getServerRtCacheSnapshot(): SanitizedRtHouseholdItem[] {
  return EMPTY_RT_CACHE;
}

function subscribeRtCache(): () => void {
  return () => {};
}

function isEstimatedCoordinate(item: SanitizedRtHouseholdItem): boolean {
  const nearFallbackCenter =
    Math.abs(item.latitude - -7.3135) < 0.00055 &&
    Math.abs(item.longitude - 112.7285) < 0.00055;
  return nearFallbackCenter || item.riskLevel === "Tinggi";
}

export function RtDashboardClient({
  section = "overview",
  official,
  initialHouseholds,
}: RtDashboardClientProps) {
  const router = useRouter();
  const {
    emergency,
    hydrated: emergencyHydrated,
    triggerBmkgAuto,
    triggerRtManual,
    deactivateEmergency,
    getCitizenCheckin,
  } = useEmergency();
  const { isOnline } = useNetworkStatus();
  const [rtAlertInput, setRtAlertInput] = useState("");
  const cachedRtHouseholds = useSyncExternalStore(
    subscribeRtCache,
    getRtCacheSnapshot,
    getServerRtCacheSnapshot
  );

  const [householdsState, setHouseholds] =
    useState<SanitizedRtHouseholdItem[]>(initialHouseholds);
  const households =
    householdsState.length > 0 ? householdsState : cachedRtHouseholds;

  useEffect(() => {
    if (official.role === "RT") {
      saveLocalSession("RT", "/dashboard/rt");
    }
  }, [official.role]);

  useEffect(() => {
    if (typeof window === "undefined" || householdsState.length === 0) return;
    try {
      const raw = JSON.stringify(householdsState);
      lastRtCacheRaw = raw;
      lastRtCacheParsed = householdsState;
      window.localStorage.setItem(RT_HOUSEHOLDS_CACHE_KEY, raw);
    } catch {
      // Ignore storage quota error
    }
  }, [householdsState]);
  const [quickFilter, setQuickFilter] = useState<MapQuickFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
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

  // Jika halaman /dashboard/rt/peta dibuka dengan ?focus=<id>, arahkan peta otomatis ke rumah tersebut
  useEffect(() => {
    if (section !== "peta" || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const focusId = params.get("focus");
    if (focusId && households.some((h) => h.id === focusId)) {
      void Promise.resolve().then(() => {
        setSelectedHouseholdId(focusId);
        setFocusNonce((n) => n + 1);
      });
    }
  }, [section, households]);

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
    const checkinRank: Record<CitizenCheckinStatus, number> = {
      BUTUH_BANTUAN: 0,
      BELUM_LAPOR: 1,
      AMAN: 2,
    };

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
      .sort((a, b) => {
        const rankA = checkinRank[getCitizenCheckin(a.familyCode)];
        const rankB = checkinRank[getCitizenCheckin(b.familyCode)];
        if (rankA !== rankB) return rankA - rankB;
        return b.latestScore - a.latestScore;
      });
  }, [households, quickFilter, searchQuery, estimatedIds, getCitizenCheckin]);

  const checkinSummary = useMemo(() => {
    let butuhBantuan = 0;
    let aman = 0;
    let belumLapor = 0;
    for (const h of households) {
      const st = getCitizenCheckin(h.familyCode);
      if (st === "BUTUH_BANTUAN") butuhBantuan += 1;
      else if (st === "AMAN") aman += 1;
      else belumLapor += 1;
    }
    return { butuhBantuan, aman, belumLapor };
  }, [households, getCitizenCheckin]);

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

  const navItems: DashboardNavItem[] = [
    {
      id: "overview",
      label: "Ringkasan RT",
      icon: "dashboard",
      href: "/dashboard/rt",
      active: section === "overview",
    },
    {
      id: "peta",
      label: "Peta Marking Jalan",
      icon: "map",
      href: "/dashboard/rt/peta",
      active: section === "peta",
    },
    {
      id: "prioritas",
      label: "Daftar Prioritas",
      icon: "format_list_numbered",
      href: "/dashboard/rt/prioritas",
      active: section === "prioritas",
    },
    {
      id: "laporan",
      label: "Laporan Kelurahan",
      icon: "send",
      href: "/dashboard/rt/laporan",
      active: section === "laporan",
    },
  ];

  const pageMeta: Record<RtSection, { title: string; description: string }> = {
    overview: {
      title: `Ringkasan Wilayah ${official.areaCode}`,
      description: `${official.name} — Pantau kesiapsiagaan rumah rentan dan kebutuhan alat bantu RT.`,
    },
    peta: {
      title: `Peta Marking Jalan ${official.areaCode}`,
      description:
        "Ketuk pin untuk melihat kebutuhan logistik, atau geser pin ke lokasi fisik rumah yang tepat.",
    },
    prioritas: {
      title: "Daftar Prioritas Evakuasi",
      description:
        "Urutan rumah dari skor risiko tertinggi. Hanya menampilkan alamat jalan dan kebutuhan logistik.",
    },
    laporan: {
      title: "Laporan Resmi Kelurahan",
      description:
        "Buat tautan laporan rekap wilayah (berlaku 7 hari) dan kirim langsung ke WhatsApp Kelurahan.",
    },
  };

  const totalDenominator = Math.max(stats.total, 1);
  const rtSpeechSummary = `${pageMeta[section].title}. ${pageMeta[section].description} Total ${stats.total} rumah terdata, ${stats.tinggi} prioritas tinggi, ${stats.sedang} waspada, dan ${stats.aman} sudah aman.${
    emergencyHydrated && emergency.status !== "idle"
      ? ` Status darurat sedang aktif. ${checkinSummary.butuhBantuan} rumah butuh bantuan, ${checkinSummary.aman} rumah sudah aman.`
      : ""
  }`;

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
      accessibilityBar={
        <AccessibilityBar
          ariaLabel="Alat Bantu Aksesibilitas RT/RW"
          fallbackSpeechText={`Selamat datang di Dasbor Pengurus RT ${official.areaCode}. Anda dapat memantau rumah prioritas, mengaktifkan siaga darurat, dan melihat peta evakuasi.`}
          pageSummaryText={rtSpeechSummary}
        />
      }
      topBanner={<OfflineStatusBanner isOnline={isOnline} />}
      statusPill={
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#ECF7EE] border border-[#B7E0C0] text-[#166534] text-[14px] font-bold">
          <MaterialIcon name="verified_user" className="text-[18px]" />
          Privasi Warga Aktif
        </span>
      }
    >
      <DashboardHeader
        title={pageMeta[section].title}
        description={pageMeta[section].description}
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

      {/* Panel Kontrol Siaga Darurat (2 Jalur Pemicu) */}
      {(section === "overview" || section === "prioritas") && (
        <section
          aria-labelledby="kontrol-darurat-heading"
          data-voice-section={`Bagian Kontrol Siaga Darurat RT. Status saat ini ${
            !emergencyHydrated || emergency.status === "idle"
              ? "Siaga Normal"
              : emergency.status === "bmkg_auto"
              ? "Darurat Otomatis BMKG"
              : "Darurat Lokal RT"
          }.`}
          className={`rounded-[20px] border-2 p-5 sm:p-6 space-y-4 ${
            emergencyHydrated && emergency.status !== "idle"
              ? "bg-[#FEF2F2] border-[#DC2626]"
              : "bg-white border-[#E4E2F2]"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <span
                className={`w-11 h-11 rounded-[14px] grid place-items-center shrink-0 ${
                  emergencyHydrated && emergency.status !== "idle"
                    ? "bg-[#DC2626] text-white"
                    : "bg-[#F1EEFF] text-[#4330AB]"
                }`}
              >
                <MaterialIcon name="campaign" className="text-[24px]" />
              </span>
              <div>
                <h2
                  id="kontrol-darurat-heading"
                  className="text-[20px] font-bold text-[#1C1A27]"
                >
                  Kontrol Siaga Darurat
                </h2>
                <p className="text-[14px] text-[#474553]">
                  Aktifkan peringatan evakuasi otomatis (simulasi BMKG) atau
                  peringatan manual lokal RT.
                </p>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border-2 text-[14px] font-bold ${
                !emergencyHydrated || emergency.status === "idle"
                  ? "bg-[#ECF7EE] border-[#166534] text-[#166534]"
                  : "bg-[#DC2626] border-[#991B1B] text-white"
              }`}
            >
              <MaterialIcon
                name={
                  !emergencyHydrated || emergency.status === "idle"
                    ? "verified_user"
                    : "warning"
                }
                className="text-[18px]"
              />
              <span>
                {!emergencyHydrated || emergency.status === "idle"
                  ? "Status: Siaga Normal"
                  : emergency.status === "bmkg_auto"
                  ? "DARURAT AKTIF (BMKG Otomatis)"
                  : "DARURAT AKTIF (Peringatan Lokal RT)"}
              </span>
            </span>
          </div>

          {emergencyHydrated && emergency.status !== "idle" && (
            <div className="p-4 rounded-[14px] bg-white border-2 border-[#DC2626] space-y-2">
              <p className="text-[15px] font-bold text-[#991B1B]">
                Pesan Peringatan Aktif: {emergency.message}
              </p>
              <div className="flex flex-wrap gap-2 text-[13px] font-bold">
                <span className="px-3 py-1 rounded-full bg-[#DC2626] text-white">
                  Butuh Bantuan: {checkinSummary.butuhBantuan}
                </span>
                <span className="px-3 py-1 rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#D97706]">
                  Belum Lapor: {checkinSummary.belumLapor}
                </span>
                <span className="px-3 py-1 rounded-full bg-[#ECF7EE] text-[#166534] border border-[#166534]">
                  Sudah Aman: {checkinSummary.aman}
                </span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
            <button
              type="button"
              onClick={() => {
                triggerBmkgAuto();
                void showSystemEmergencyNotification(
                  "SIKAWAL: Simulasi Peringatan BMKG Aktif",
                  "Peringatan dini gempa paralel telah dikirim ke seluruh perangkat warga."
                );
                setStatusNotice(
                  "Simulasi Peringatan BMKG (Otomatis Paralel) diaktifkan ke seluruh perangkat warga."
                );
              }}
              className="lg:col-span-4 min-h-[52px] px-4 rounded-full bg-[#B45309] hover:bg-[#92400E] text-white font-bold text-[15px] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <MaterialIcon name="notifications_active" className="text-[20px]" />
              <span>Simulasi Peringatan BMKG (Otomatis Paralel)</span>
            </button>

            <div className="lg:col-span-5 flex flex-col sm:flex-row gap-2">
              <label htmlFor="rt-emergency-msg" className="sr-only">
                Pesan peringatan darurat RT
              </label>
              <input
                id="rt-emergency-msg"
                type="text"
                value={rtAlertInput}
                onChange={(e) => setRtAlertInput(e.target.value)}
                placeholder="Tulis pesan singkat darurat RT (opsional)..."
                className="flex-1 min-w-0 min-h-[52px] px-4 rounded-full border border-[#C9C4D5] bg-[#FBFBFB] text-[15px] text-[#1C1A27] focus:bg-white focus:border-[#4330AB]"
              />
              <button
                type="button"
                onClick={() => {
                  triggerRtManual(rtAlertInput);
                  void showSystemEmergencyNotification(
                    `SIKAWAL: Peringatan Darurat ${official.areaCode}`,
                    rtAlertInput.trim() ||
                      "Relawan RT bersiaga. Segera lakukan evakuasi aman."
                  );
                  setStatusNotice(
                    "Peringatan Darurat RT (Lokal) berhasil dikirim ke mode warga."
                  );
                }}
                className="min-h-[52px] px-5 rounded-full bg-[#DC2626] hover:bg-[#991B1B] text-white font-bold text-[15px] inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer transition-colors"
              >
                <MaterialIcon name="campaign" className="text-[20px]" />
                <span>Kirim Peringatan Darurat RT (Lokal)</span>
              </button>
            </div>

            <button
              type="button"
              disabled={!emergencyHydrated || emergency.status === "idle"}
              onClick={() => {
                deactivateEmergency();
                setStatusNotice("Mode Darurat telah dimatikan. Status kembali normal.");
              }}
              className="lg:col-span-3 min-h-[52px] px-4 rounded-full border-2 border-[#166534] bg-white hover:bg-[#ECF7EE] disabled:opacity-45 text-[#166534] font-bold text-[15px] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <MaterialIcon name="power_settings_new" className="text-[20px]" />
              <span>Matikan Mode Darurat</span>
            </button>
          </div>
        </section>
      )}

      {section === "overview" ? (
        <>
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

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <DashboardWidget
              title="3 Rumah Prioritas Teratas"
              subtitle="Rumah dengan skor bahaya tertinggi di wilayah RT Anda."
              icon="warning"
              headerAction={
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-voice-skip-auto="true"
                    onClick={() => {
                      const topSummary = filteredHouseholds
                        .slice(0, 3)
                        .map((h, i) => {
                          const st = emergencyHydrated
                            ? getCitizenCheckin(h.familyCode)
                            : "BELUM_LAPOR";
                          return `Prioritas ${i + 1}: ${h.streetAddress}, status ${st === "BUTUH_BANTUAN" ? "Butuh Bantuan" : st === "AMAN" ? "Sudah Aman" : "Belum Lapor"}, skor ${h.latestScore}. ${getPublicDispatchNoteForHousehold(h)}`;
                        })
                        .join(". ");
                      speakText(
                        topSummary || "Belum ada data rumah prioritas."
                      );
                    }}
                    className="min-h-[40px] px-3.5 rounded-full border-2 border-[#166534] bg-[#ECF7EE] text-[#166534] font-bold text-[13px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <MaterialIcon name="volume_up" className="text-[17px]" />
                    <span>Bacakan</span>
                  </button>
                  <Link
                    href="/dashboard/rt/prioritas"
                    className="min-h-[40px] px-4 rounded-full border border-[#4330AB] text-[#4330AB] hover:bg-[#F1EEFF] font-bold text-[14px] inline-flex items-center gap-1"
                  >
                    <span>Lihat Semua</span>
                    <MaterialIcon name="arrow_forward" className="text-[16px]" />
                  </Link>
                </div>
              }
              className="xl:col-span-7"
            >
              <div className="space-y-3">
                {filteredHouseholds.slice(0, 3).map((item) => {
                  const badge = getRiskBadgeConfig(item.riskLevel);
                  const checkinStatus = emergencyHydrated
                    ? getCitizenCheckin(item.familyCode)
                    : "BELUM_LAPOR";
                  const checkinBadge = getCheckinBadgeConfig(checkinStatus);
                  const dispatchNote = getPublicDispatchNoteForHousehold(item);
                  return (
                    <div
                      key={item.id}
                      className={`p-4 rounded-[16px] border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        checkinStatus === "BUTUH_BANTUAN"
                          ? "border-[#DC2626] bg-[#FEF2F2]"
                          : "border-[#E4E2F2] bg-[#FBFBFB]"
                      }`}
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[12px] font-bold ${badge.badgeClass}`}
                          >
                            {badge.label} &bull; {item.latestScore}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[12px] font-bold ${checkinBadge.badgeClass}`}
                          >
                            <MaterialIcon
                              name={checkinBadge.icon}
                              className="text-[14px]"
                            />
                            <span>{checkinBadge.label}</span>
                          </span>
                          <span className="font-mono text-[13px] font-bold text-[#4330AB]">
                            {item.familyCode}
                          </span>
                        </div>
                        <p className="font-bold text-[17px] text-[#1C1A27]">
                          {item.streetAddress}
                        </p>
                        <p className="text-[14px] text-[#474553]">
                          {item.publicLogisticsLabel}
                        </p>
                        <p className="text-[13px] font-semibold text-[#4330AB] bg-[#F1EEFF]/70 border border-[#E4E2F2] rounded-[10px] px-3 py-1.5">
                          Instruksi Relawan: {dispatchNote}
                        </p>
                      </div>
                      <Link
                        href={`/dashboard/rt/peta?focus=${item.id}`}
                        className="min-h-[44px] px-4 rounded-full border-2 border-[#4330AB] bg-white hover:bg-[#4330AB] text-[#4330AB] hover:text-white font-bold text-[14px] inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
                      >
                        <MaterialIcon name="location_on" className="text-[18px]" />
                        <span>Lihat di Peta</span>
                      </Link>
                    </div>
                  );
                })}
              </div>
            </DashboardWidget>

            <div className="xl:col-span-5 space-y-6">
              <DashboardWidget
                title="Ringkasan Logistik RT"
                subtitle="Kebutuhan alat bantu dan kalibrasi titik peta."
                icon="medical_services"
                headerAction={
                  <Link
                    href="/dashboard/rt/peta"
                    className="text-[14px] font-bold text-[#4330AB] hover:underline"
                  >
                    Buka Peta
                  </Link>
                }
              >
                <div className="space-y-2.5">
                  <div className="p-3.5 rounded-[14px] bg-[#FBFBFB] border border-[#E4E2F2] flex items-center justify-between">
                    <span className="text-[15px] font-bold text-[#1C1A27]">
                      Kursi Roda / Papan Ramp
                    </span>
                    <span className="px-3 py-0.5 rounded-full bg-[#F1EEFF] text-[#4330AB] font-bold text-[14px]">
                      {stats.butuhKursiRoda} rumah
                    </span>
                  </div>
                  <div className="p-3.5 rounded-[14px] bg-[#FBFBFB] border border-[#E4E2F2] flex items-center justify-between">
                    <span className="text-[15px] font-bold text-[#1C1A27]">
                      Tandu Evakuasi
                    </span>
                    <span className="px-3 py-0.5 rounded-full bg-[#FEE2E2] text-[#991B1B] font-bold text-[14px]">
                      {stats.butuhTandu} rumah
                    </span>
                  </div>
                  <div className="p-3.5 rounded-[14px] bg-[#FBFBFB] border border-[#E4E2F2] flex items-center justify-between">
                    <span className="text-[15px] font-bold text-[#1C1A27]">
                      Pin Perlu Kalibrasi
                    </span>
                    <span className="px-3 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] font-bold text-[14px]">
                      {stats.perluKalibrasi} titik
                    </span>
                  </div>
                </div>
              </DashboardWidget>

              <DashboardWidget
                title="Komposisi Kesiapsiagaan RT"
                subtitle="Proporsi tingkat risiko rumah rentan."
                icon="analytics"
              >
                <div className="space-y-3.5">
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
                    const pct = Math.round(
                      (row.count / totalDenominator) * 100
                    );
                    return (
                      <div key={row.label} className="space-y-1">
                        <div className="flex justify-between text-[14px] font-bold">
                          <span className="text-[#1C1A27]">{row.label}</span>
                          <span className="text-[#474553] tabular-nums">
                            {row.count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2.5 rounded-full bg-[#EBE5F8] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${row.bar}`}
                            style={{
                              width: `${Math.max(pct, row.count > 0 ? 8 : 0)}%`,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </DashboardWidget>
            </div>
          </div>
        </>
      ) : section === "peta" ? (
        <DashboardWidget
          title="Peta Interaktif Wilayah RT (OpenStreetMap)"
          subtitle="Filter pin berdasarkan risiko atau kebutuhan alat, lalu geser pin jika posisi rumah perlu disesuaikan."
          icon="map"
        >
          <div className="space-y-4">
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
      ) : section === "prioritas" ? (
        <div className="space-y-4">
          <div className="p-3.5 rounded-[16px] bg-[#ECF7EE] border border-[#B7E0C0] text-[#166534] text-[15px] font-bold flex items-start gap-2.5">
            <MaterialIcon
              name="verified_user"
              className="text-[20px] shrink-0 mt-0.5"
            />
            <span>
              Demi privasi warga, hanya alamat jalan dan kebutuhan logistik
              evakuasi yang ditampilkan.
            </span>
          </div>

          <DashboardWidget
            title="Daftar Lengkap Prioritas Evakuasi"
            subtitle="Gunakan kotak pencarian di atas atau filter cepat untuk menemukan rumah."
            icon="format_list_numbered"
            headerAction={
              <span className="px-3 py-1 rounded-full bg-[#F1EEFF] text-[#4330AB] text-[14px] font-bold">
                {filteredHouseholds.length} rumah
              </span>
            }
          >
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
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

              {filteredHouseholds.length === 0 ? (
                <div className="rounded-[16px] border border-dashed border-[#C9C4D5] bg-[#FBFBFB] p-6 text-center text-[#474553]">
                  Tidak ada rumah yang cocok dengan filter atau pencarian saat
                  ini.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredHouseholds.map((item) => {
                    const badge = getRiskBadgeConfig(item.riskLevel);
                    const isEstimated = estimatedIds.has(item.id);
                    const checkinStatus = emergencyHydrated
                      ? getCitizenCheckin(item.familyCode)
                      : "BELUM_LAPOR";
                    const checkinBadge = getCheckinBadgeConfig(checkinStatus);
                    const dispatchNote = getPublicDispatchNoteForHousehold(item);
                    return (
                      <article
                        key={item.id}
                        className={`rounded-[16px] border-2 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                          checkinStatus === "BUTUH_BANTUAN"
                            ? "border-[#DC2626] bg-[#FEF2F2]"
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
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[13px] font-bold ${checkinBadge.badgeClass}`}
                            >
                              <MaterialIcon
                                name={checkinBadge.icon}
                                className="text-[15px]"
                              />
                              <span>{checkinBadge.label}</span>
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
                          <p className="text-[14px] font-semibold text-[#4330AB] bg-[#F1EEFF]/70 border border-[#E4E2F2] rounded-[12px] px-3 py-2">
                            Instruksi Relawan: {dispatchNote}
                          </p>
                        </div>

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                          <button
                            type="button"
                            data-voice-skip-auto="true"
                            onClick={() =>
                              speakText(
                                `Rumah ${item.streetAddress}, kode ${item.familyCode}, skor risiko ${item.latestScore}, status ${checkinBadge.label}. Kebutuhan: ${item.publicLogisticsLabel}. Instruksi Relawan: ${dispatchNote}`
                              )
                            }
                            aria-label={`Bacakan detail rumah ${item.streetAddress}`}
                            className="min-h-[44px] px-3.5 rounded-full border-2 border-[#166534] bg-[#ECF7EE] text-[#166534] font-bold text-[14px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <MaterialIcon name="volume_up" className="text-[18px]" />
                            <span>Bacakan</span>
                          </button>

                          <Link
                            href={`/dashboard/rt/peta?focus=${item.id}`}
                            className="min-h-[44px] px-4 rounded-full border-2 border-[#4330AB] bg-white hover:bg-[#4330AB] text-[#4330AB] hover:text-white font-bold text-[14px] inline-flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <MaterialIcon
                              name="location_on"
                              className="text-[18px]"
                            />
                            <span>Lihat di Peta</span>
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </DashboardWidget>
        </div>
      ) : (
        /* section === "laporan" */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <DashboardWidget
            title="Bagikan Laporan Kelurahan via WhatsApp"
            subtitle="Membuat tautan laporan anonim yang berlaku 7 hari dan dapat diunduh sebagai PDF atau CSV oleh pihak Kelurahan."
            icon="send"
            className="lg:col-span-7"
          >
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-[14px] bg-[#FBFBFB] border border-[#E4E2F2]">
                  <span className="block text-[13px] font-bold text-[#474553]">
                    Total Rumah
                  </span>
                  <span className="text-[24px] font-extrabold text-[#4330AB]">
                    {stats.total}
                  </span>
                </div>
                <div className="p-3.5 rounded-[14px] bg-[#FEE2E2]/50 border border-[#DC2626]/30">
                  <span className="block text-[13px] font-bold text-[#991B1B]">
                    Merah
                  </span>
                  <span className="text-[24px] font-extrabold text-[#DC2626]">
                    {stats.tinggi}
                  </span>
                </div>
                <div className="p-3.5 rounded-[14px] bg-[#FEF3C7]/60 border border-[#D97706]/30">
                  <span className="block text-[13px] font-bold text-[#92400E]">
                    Oranye
                  </span>
                  <span className="text-[24px] font-extrabold text-[#B45309]">
                    {stats.sedang}
                  </span>
                </div>
                <div className="p-3.5 rounded-[14px] bg-[#ECF7EE] border border-[#B7E0C0]">
                  <span className="block text-[13px] font-bold text-[#166534]">
                    Hijau
                  </span>
                  <span className="text-[24px] font-extrabold text-[#166534]">
                    {stats.aman}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSendKelurahanWhatsApp}
                disabled={generatingWaLink}
                className="w-full min-h-[56px] px-6 rounded-full bg-[#166534] hover:bg-[#14532d] disabled:opacity-60 text-white font-bold text-[17px] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <MaterialIcon name="send" className="text-[22px]" />
                <span>
                  {generatingWaLink
                    ? "Menyiapkan Tautan Laporan..."
                    : "Buat Tautan 7 Hari & Kirim ke WhatsApp"}
                </span>
              </button>
            </div>
          </DashboardWidget>

          <DashboardWidget
            title="Apa yang Terkirim ke Kelurahan?"
            subtitle="Jaminan privasi warga di tingkat Kelurahan."
            icon="verified_user"
            className="lg:col-span-5"
          >
            <ul className="space-y-2.5 text-[15px] text-[#474553]">
              <li className="flex items-start gap-2">
                <MaterialIcon
                  name="check_circle"
                  className="text-[19px] text-[#166534] shrink-0 mt-0.5"
                />
                <span>Rekap jumlah rumah rentan &amp; skor kesiapan per RT.</span>
              </li>
              <li className="flex items-start gap-2">
                <MaterialIcon
                  name="check_circle"
                  className="text-[19px] text-[#166534] shrink-0 mt-0.5"
                />
                <span>
                  Total kebutuhan kursi roda, tandu, papan ramp, dan relawan.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <MaterialIcon
                  name="block"
                  className="text-[19px] text-[#DC2626] shrink-0 mt-0.5"
                />
                <span>
                  Tidak pernah menyertakan foto kamar, NIK, atau catatan pribadi
                  keluarga.
                </span>
              </li>
            </ul>
          </DashboardWidget>
        </div>
      )}
    </DashboardLayout>
  );
}
