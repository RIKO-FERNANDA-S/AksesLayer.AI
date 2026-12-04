// app/warga/periksa/PeriksaClient.tsx
"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DashboardLayout,
  type DashboardNavItem,
} from "@/components/dashboard/DashboardLayout";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { MaterialIcon } from "@/components/dashboard/MaterialIcon";
import { AccessibilityBar } from "@/components/warga/AccessibilityBar";
import { ShareFamilyAccessCard } from "@/components/warga/ShareFamilyAccessCard";
import {
  EmergencyActiveBanner,
  saveAdaptiveSopOfflineCache,
} from "@/components/warga/EmergencyActiveBanner";
import { OfflineStatusBanner } from "@/components/pwa/OfflineStatusBanner";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { useOfflineActionQueue } from "@/lib/offline-queue";
import { getHazardByCode } from "@/lib/hazard-catalog";
import { calculateDeterministicTriage } from "@/lib/triage-engine";
import {
  getDisabilityProfileMeta,
  mapProfileToVulnerableCategory,
  normalizeDisabilityProfile,
} from "@/lib/disability-profile";
import { speakText } from "@/lib/speech";
import { clearFamilyPinHint, clearLocalSession } from "@/lib/local-session";
import type { ConfirmedHazard } from "@/lib/contracts";

const MAX_FILE_BYTES = 12 * 1024 * 1024; // 12 MB
const MAX_UPLOAD_DIMENSION = 1600;
const LOCAL_STORAGE_CACHE_KEY = "kawal_ai_household_offline_cache_v2";

let lastPeriksaCacheRaw: string | null | undefined;
let lastPeriksaHousehold: HouseholdContext | null = null;

function subscribePeriksaCache(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  const handler = (e: StorageEvent) => {
    if (e.key === null || e.key === LOCAL_STORAGE_CACHE_KEY) {
      onStoreChange();
    }
  };
  window.addEventListener("storage", handler);
  return () => window.removeEventListener("storage", handler);
}

function getPeriksaCacheSnapshot(): HouseholdContext | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_CACHE_KEY);
    if (raw === lastPeriksaCacheRaw) return lastPeriksaHousehold;
    lastPeriksaCacheRaw = raw;
    if (!raw) {
      lastPeriksaHousehold = null;
      return null;
    }
    const parsed = JSON.parse(raw) as { household?: HouseholdContext };
    lastPeriksaHousehold = parsed?.household?.familyCode ? parsed.household : null;
    return lastPeriksaHousehold;
  } catch {
    return null;
  }
}

function getServerPeriksaCacheSnapshot(): HouseholdContext | null {
  return null;
}

async function compressPhotoForUpload(file: File): Promise<File> {
  if (typeof window === "undefined" || file.size <= 700 * 1024) {
    return file;
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Image decode failed"));
      el.src = objectUrl;
    });

    const scale = Math.min(
      1,
      MAX_UPLOAD_DIMENSION / Math.max(img.naturalWidth || 1, img.naturalHeight || 1)
    );
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.82)
    );
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, ".jpg") || "foto.jpg", {
      type: "image/jpeg",
    });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

interface HouseholdContext {
  id: string;
  familyCode: string;
  familyName?: string;
  rtCode: string;
  vulnerabilityType: string;
  companionCount: number;
  streetAddress?: string;
  hasPin?: boolean;
}

interface LocalPhoto {
  file: File;
  previewUrl: string;
}

interface FindingItem {
  code: string;
  zone: "KAMAR" | "TERAS";
  label: string;
  detail: string;
  mitigation?: string;
  adaptiveTip?: string;
  timeEstimate?: string;
  riskLevel?: "HIGH" | "MEDIUM" | "LOW";
  weight: number;
  checked: boolean;
}

interface InspectionResult {
  noteId: string;
  score: number;
  observationNote: string;
  personalMessage: string;
  adaptiveSop: string[];
  priorityActions: string[];
  isFallback: boolean;
  findings: FindingItem[];
  saved: boolean;
}

interface PeriksaClientProps {
  household: HouseholdContext | null;
}

function getScoreStatus(score: number) {
  if (score >= 65) {
    return {
      label: "Perlu Segera Dirapikan",
      icon: "warning",
      boxClass: "bg-[#FEE2E2] border-[#DC2626] text-[#991B1B]",
      scoreClass: "text-[#DC2626]",
    };
  }
  if (score >= 35) {
    return {
      label: "Waspada",
      icon: "info",
      boxClass: "bg-[#FEF3C7] border-[#D97706] text-[#92400E]",
      scoreClass: "text-[#B45309]",
    };
  }
  return {
    label: "Rumah Sudah Aman",
    icon: "check_circle",
    boxClass: "bg-[#ECF7EE] border-[#166534] text-[#166534]",
    scoreClass: "text-[#166534]",
  };
}

export function PeriksaClient({ household: propHousehold }: PeriksaClientProps) {
  const router = useRouter();
  const { isOnline } = useNetworkStatus();
  const offlineQueue = useOfflineActionQueue();
  const cachedHousehold = useSyncExternalStore(
    subscribePeriksaCache,
    getPeriksaCacheSnapshot,
    getServerPeriksaCacheSnapshot
  );
  const household = propHousehold || cachedHousehold;
  const [loggingOut, setLoggingOut] = useState(false);

  // State foto lokal (tidak memicu pemeriksaan otomatis)
  const [kamarPhoto, setKamarPhoto] = useState<LocalPhoto | null>(null);
  const [terasPhoto, setTerasPhoto] = useState<LocalPhoto | null>(null);

  // Validasi per zona & pesan galat
  const [kamarError, setKamarError] = useState<string | null>(null);
  const [terasError, setTerasError] = useState<string | null>(null);
  const [missingZone, setMissingZone] = useState<"kamar" | "teras" | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Status pemeriksaan & hasil
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<InspectionResult | null>(null);
  const [savingVerification, setSavingVerification] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  // Refs untuk input file & scroll ke zona kosong
  const zone1Ref = useRef<HTMLElement | null>(null);
  const zone2Ref = useRef<HTMLElement | null>(null);
  const kamarCameraRef = useRef<HTMLInputElement | null>(null);
  const kamarGalleryRef = useRef<HTMLInputElement | null>(null);
  const terasCameraRef = useRef<HTMLInputElement | null>(null);
  const terasGalleryRef = useRef<HTMLInputElement | null>(null);

  // Refs untuk memastikan revokeObjectURL dipanggil saat unmount
  const kamarUrlRef = useRef<string | null>(null);
  const terasUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (kamarUrlRef.current) URL.revokeObjectURL(kamarUrlRef.current);
      if (terasUrlRef.current) URL.revokeObjectURL(terasUrlRef.current);
    };
  }, []);

  const clearAllLocalPhotos = () => {
    if (kamarUrlRef.current) {
      URL.revokeObjectURL(kamarUrlRef.current);
      kamarUrlRef.current = null;
    }
    if (terasUrlRef.current) {
      URL.revokeObjectURL(terasUrlRef.current);
      terasUrlRef.current = null;
    }
    setKamarPhoto(null);
    setTerasPhoto(null);
  };

  const handleSelectFile = (
    zone: "kamar" | "teras",
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const setZoneErr = zone === "kamar" ? setKamarError : setTerasError;
    setZoneErr(null);
    setFormError(null);
    if (missingZone === zone) setMissingZone(null);

    if (!file.type || !file.type.startsWith("image/")) {
      setZoneErr(
        "Berkas yang dipilih bukan foto. Pilih gambar berformat JPG atau PNG."
      );
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setZoneErr(
        "Ukuran foto terlalu besar (lebih dari 12 MB). Pilih foto yang lebih kecil atau ambil ulang."
      );
      return;
    }

    const nextUrl = URL.createObjectURL(file);
    if (zone === "kamar") {
      if (kamarUrlRef.current) URL.revokeObjectURL(kamarUrlRef.current);
      kamarUrlRef.current = nextUrl;
      setKamarPhoto({ file, previewUrl: nextUrl });
    } else {
      if (terasUrlRef.current) URL.revokeObjectURL(terasUrlRef.current);
      terasUrlRef.current = nextUrl;
      setTerasPhoto({ file, previewUrl: nextUrl });
    }
  };

  const handleRemovePhoto = (zone: "kamar" | "teras") => {
    if (zone === "kamar") {
      if (kamarUrlRef.current) {
        URL.revokeObjectURL(kamarUrlRef.current);
        kamarUrlRef.current = null;
      }
      setKamarPhoto(null);
      setKamarError(null);
    } else {
      if (terasUrlRef.current) {
        URL.revokeObjectURL(terasUrlRef.current);
        terasUrlRef.current = null;
      }
      setTerasPhoto(null);
      setTerasError(null);
    }
    setFormError(null);
  };

  const photoCount = (kamarPhoto ? 1 : 0) + (terasPhoto ? 1 : 0);

  const handleSubmitPhotos = async () => {
    if (isSubmitting) return;
    setFormError(null);

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scrollBehavior: ScrollBehavior = prefersReduced ? "auto" : "smooth";

    if (!kamarPhoto) {
      setMissingZone("kamar");
      setKamarError("Foto kamar tidur belum ada");
      setFormError(
        "Foto kamar tidur belum ada. Ambil atau pilih foto terlebih dahulu."
      );
      zone1Ref.current?.scrollIntoView({
        behavior: scrollBehavior,
        block: "center",
      });
      return;
    }

    if (!terasPhoto) {
      setMissingZone("teras");
      setTerasError("Foto teras belum ada");
      setFormError(
        "Foto teras belum ada. Ambil atau pilih foto terlebih dahulu."
      );
      zone2Ref.current?.scrollIntoView({
        behavior: scrollBehavior,
        block: "center",
      });
      return;
    }

    setMissingZone(null);
    setKamarError(null);
    setTerasError(null);
    setIsSubmitting(true);

    try {
      const [kamarUpload, terasUpload] = await Promise.all([
        compressPhotoForUpload(kamarPhoto.file),
        compressPhotoForUpload(terasPhoto.file),
      ]);

      const formData = new FormData();
      formData.append("kamar_foto", kamarUpload);
      formData.append("teras_foto", terasUpload);
      if (household?.id) formData.append("household_id", household.id);
      if (household?.familyCode) {
        formData.append("family_code", household.familyCode);
      }
      if (household?.rtCode) formData.append("rt_code", household.rtCode);
      if (household?.vulnerabilityType) {
        formData.append("vulnerability_type", household.vulnerabilityType);
      }
      formData.append("companion_count", String(household?.companionCount ?? 1));

      const res = await fetch("/api/periksa", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || !data?.success) {
        setFormError(
          data?.error ||
            "Pemeriksaan belum berhasil. Foto Anda masih ada di layar, silakan coba lagi."
        );
        setIsSubmitting(false);
        return;
      }

      // Hapus seluruh pratinjau dan referensi foto segera setelah hasil diterima
      clearAllLocalPhotos();

      const findings: FindingItem[] = Array.isArray(data.findings)
        ? data.findings.map(
            (item: {
              code: string;
              zone: "KAMAR" | "TERAS";
              label: string;
              detail: string;
              mitigation?: string;
              adaptiveTip?: string;
              timeEstimate?: string;
              riskLevel?: "HIGH" | "MEDIUM" | "LOW";
              weight: number;
            }) => ({
              ...item,
              checked: true,
            })
          )
        : [];

      const profileMeta = getDisabilityProfileMeta(household?.vulnerabilityType);
      const nextAdaptiveSop =
        Array.isArray(data.adaptiveSop) && data.adaptiveSop.length > 0
          ? data.adaptiveSop
          : profileMeta.baseAdaptiveSop;
      saveAdaptiveSopOfflineCache(nextAdaptiveSop);

      // Simpan skor terbaru ke cache offline keluarga
      try {
        const rawCache = window.localStorage.getItem(LOCAL_STORAGE_CACHE_KEY);
        const parsedCache = rawCache ? JSON.parse(rawCache) : {};
        window.localStorage.setItem(
          LOCAL_STORAGE_CACHE_KEY,
          JSON.stringify({
            ...parsedCache,
            household: {
              ...(parsedCache?.household || household || {}),
              latestScore: Number(data.score ?? 50),
            },
            updatedAt: new Date().toISOString(),
          })
        );
      } catch {
        // Ignore storage error
      }

      setResult({
        noteId: String(data.noteId || ""),
        score: Number(data.score ?? 50),
        observationNote: String(data.observationNote || ""),
        personalMessage: String(data.personalMessage || ""),
        adaptiveSop: nextAdaptiveSop,
        priorityActions: Array.isArray(data.priorityActions)
          ? data.priorityActions
          : [],
        isFallback: Boolean(data.isFallback),
        findings,
        saved: false,
      });
      setSaveMessage(null);
    } catch {
      setFormError(
        "Koneksi terputus saat memeriksa foto. Foto Anda masih ada di layar, silakan ketuk Periksa Foto lagi."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSetFindingConfirmed = (index: number, confirmed: boolean) => {
    setResult((prev) => {
      if (!prev) return prev;
      const nextFindings = prev.findings.map((item, idx) =>
        idx === index ? { ...item, checked: confirmed } : item
      );

      // Hitung ulang skor & SOP adaptif sesuai rumus keselamatan rumah BNPB
      const confirmedPayload: ConfirmedHazard[] = nextFindings
        .map((f) => {
          const cat = getHazardByCode(f.code);
          if (!cat) return null;
          return {
            hazard_code: cat.code,
            zone: cat.zone,
            confidence: 0.9,
            visual_evidence: f.detail || cat.name_id,
            confirmed: f.checked,
            is_resolved: false,
            catalog_data: cat,
          } as ConfirmedHazard;
        })
        .filter((x): x is ConfirmedHazard => x !== null);

      const triage = calculateDeterministicTriage({
        category: mapProfileToVulnerableCategory(household?.vulnerabilityType),
        healthyHelpersCount: household?.companionCount ?? 1,
        confirmedHazards: confirmedPayload,
        disabilityProfile: normalizeDisabilityProfile(
          household?.vulnerabilityType
        ),
      });

      return {
        ...prev,
        findings: nextFindings,
        score: Math.round(triage.finalScore),
        adaptiveSop: triage.adaptive_sop,
        saved: false,
      };
    });
    setSaveMessage(null);
  };

  const handleSaveVerification = async () => {
    if (!result || savingVerification) return;
    setSavingVerification(true);
    setFormError(null);
    setSaveMessage(null);

    try {
      const confirmedCount = result.findings.filter((f) => f.checked).length;
      if (result.noteId) {
        const res = await fetch("/api/notes", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            noteId: result.noteId,
            scoreAfter: result.score,
            isResolved: confirmedCount === 0,
          }),
        });
        if (!res.ok) {
          setFormError("Gagal menyimpan hasil verifikasi. Silakan coba lagi.");
          setSavingVerification(false);
          return;
        }
      }

      setResult((prev) => (prev ? { ...prev, saved: true } : prev));
      setSaveMessage(
        "Hasil verifikasi sudah disimpan. Anda dapat melihat langkah perbaikan di menu Panduan."
      );
    } catch {
      setFormError("Kendala koneksi saat menyimpan verifikasi.");
    } finally {
      setSavingVerification(false);
    }
  };

  const handleRetake = () => {
    clearAllLocalPhotos();
    setResult(null);
    setFormError(null);
    setKamarError(null);
    setTerasError(null);
    setMissingZone(null);
    setSaveMessage(null);
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    clearLocalSession();
    clearFamilyPinHint(household?.familyCode);
    try {
      localStorage.removeItem(LOCAL_STORAGE_CACHE_KEY);
      await fetch("/api/auth/warga-logout", { method: "POST" });
    } catch {
      // Ignore
    }
    router.push("/login");
    router.refresh();
  };

  const navItems: DashboardNavItem[] = [
    {
      id: "overview",
      label: "Ringkasan Rumah",
      icon: "dashboard",
      href: "/warga",
      active: false,
    },
    {
      id: "periksa",
      label: "Periksa Rumah",
      icon: "photo_camera",
      href: "/warga/periksa",
      active: true,
    },
    {
      id: "panduan",
      label: "Panduan 3 Langkah",
      icon: "checklist",
      href: "/warga/panduan",
      active: false,
    },
    {
      id: "catatan",
      label: "Catatan Keluarga",
      icon: "lock",
      href: "/warga/catatan",
      active: false,
    },
    {
      id: "riwayat",
      label: "Riwayat & Keamanan",
      icon: "history",
      href: "/warga/riwayat",
      active: false,
    },
    {
      id: "pengaturan",
      label: "Pengaturan Keluarga",
      icon: "settings",
      href: "/warga/pengaturan",
      active: false,
    },
  ];

  const userName =
    household?.familyName ||
    (household?.familyCode
      ? `Keluarga ${household.familyCode}`
      : "Keluarga Siaga");
  const initials = userName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  const scoreStatus = result ? getScoreStatus(result.score) : null;
  const profileMeta = getDisabilityProfileMeta(household?.vulnerabilityType);
  const pageSpeechSummary = result
    ? `Hasil pemeriksaan rumah Anda mendapat skor ${result.score} dari 100 dengan status ${scoreStatus?.label}. ${result.observationNote}. ${result.priorityActions.join(". ")}`
    : "Halaman Periksa Rumah Anda. Pilih foto kamar tidur dan foto teras, pintu, dan gang, lalu ketuk Periksa Foto.";

  return (
    <DashboardLayout
      navItems={navItems}
      userName={userName}
      userRoleLabel={`Warga • ${household?.rtCode || "RT05-RW02"}`}
      userInitials={initials || "KW"}
      onLogout={handleLogout}
      loggingOut={loggingOut}
      settingsHref="/warga/pengaturan"
      settingsLabel="Pengaturan Keluarga"
      accessibilityBar={<AccessibilityBar pageSummaryText={pageSpeechSummary} />}
      statusPill={
        isOnline ? (
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#ECF7EE] border border-[#B7E0C0] text-[#166534] text-[14px] font-bold">
            <MaterialIcon name="offline_pin" className="text-[18px]" />
            <span>Siap tanpa sinyal</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FEF3C7] border border-[#D97706] text-[#92400E] text-[14px] font-bold">
            <MaterialIcon name="wifi_off" className="text-[18px]" />
            <span>Tanpa sinyal</span>
          </span>
        )
      }
      topBanner={
        <OfflineStatusBanner
          isOnline={isOnline}
          pendingCount={offlineQueue.length}
        />
      }
    >
      <div className="max-w-[780px] space-y-6 text-[18px] leading-[1.6]">
        <EmergencyActiveBanner
          familyCode={household?.familyCode}
          familyName={household?.familyName}
          streetAddress={household?.streetAddress}
          rtCode={household?.rtCode}
          vulnerabilityType={household?.vulnerabilityType}
          adaptiveSop={result?.adaptiveSop || profileMeta.baseAdaptiveSop}
        />

        <DashboardHeader
          title="Periksa Rumah Anda"
          description="Ambil atau pilih foto kamar tidur dan area pintu keluar agar jalur evakuasi keluarga tetap aman."
        />

        {/* LAYAR HASIL & VERIFIKASI */}
        {result && scoreStatus ? (
          <div className="space-y-6">
            <div
              role="status"
              className="p-4 rounded-[18px] bg-[#ECF7EE] border-2 border-[#166534] text-[#166534] font-bold text-[18px] flex items-center gap-3"
            >
              <MaterialIcon
                name="check_circle"
                className="text-[26px] shrink-0"
              />
              <span>Foto sudah dihapus</span>
            </div>

            <section
              aria-labelledby="hasil-skor-heading"
              className="bg-white rounded-[20px] border border-[#E4E2F2] p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2
                  id="hasil-skor-heading"
                  className="text-[18px] font-bold text-[#474553]"
                >
                  Hasil Pemeriksaan Rumah
                </h2>
                <button
                  type="button"
                  data-voice-skip-auto="true"
                  onClick={() =>
                    speakText(
                      `Skor risiko rumah Anda ${result.score} dari 100, status ${scoreStatus.label}. ${result.observationNote}`
                    )
                  }
                  className="min-h-[48px] px-4 rounded-full border-2 border-[#166534] bg-[#ECF7EE] hover:bg-[#dcf2e1] text-[#166534] font-bold text-[15px] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <MaterialIcon name="volume_up" className="text-[20px]" />
                  <span>Bacakan Hasil</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-baseline gap-1.5">
                  <span
                    className={`text-[48px] font-extrabold leading-none tabular-nums ${scoreStatus.scoreClass}`}
                  >
                    {result.score}
                  </span>
                  <span className="text-[20px] font-bold text-[#474553]">
                    / 100
                  </span>
                </div>

                <span
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border-2 text-[18px] font-bold ${scoreStatus.boxClass}`}
                >
                  <MaterialIcon
                    name={scoreStatus.icon}
                    className="text-[24px]"
                  />
                  <span>{scoreStatus.label}</span>
                </span>
              </div>

              {result.observationNote && (
                <p className="p-4 rounded-[14px] bg-[#FBFBFB] border border-[#E4E2F2] text-[18px] text-[#1C1A27]">
                  {result.observationNote}
                </p>
              )}
            </section>

            <section
              aria-labelledby="daftar-temuan-heading"
              className="bg-white rounded-[20px] border border-[#E4E2F2] p-6 space-y-4"
            >
              <div className="space-y-1">
                <h2
                  id="daftar-temuan-heading"
                  className="text-[22px] font-bold text-[#1C1A27]"
                >
                  Konfirmasi Kondisi di Rumah Anda
                </h2>
                <p className="text-[18px] text-[#474553]">
                  {result.findings.length > 0
                    ? "Periksa setiap temuan di bawah, lalu ketuk Benar Ada atau Tidak Ada agar perhitungan sesuai kenyataan."
                    : "Tidak ditemukan rintangan berbahaya yang menonjol pada kedua foto rumah Anda."}
                </p>
              </div>

              {result.findings.length > 0 && (
                <div className="space-y-4">
                  {result.findings.map((item, idx) => (
                    <article
                      key={`${item.code}-${idx}`}
                      className={`p-4 sm:p-5 rounded-[16px] border-2 space-y-3 ${
                        item.checked
                          ? "border-[#4330AB] bg-[#F1EEFF]/60"
                          : "border-[#E4E2F2] bg-[#FBFBFB]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[14px] font-bold text-[#4330AB]">
                            {item.zone === "TERAS"
                              ? "Teras, Pintu & Gang"
                              : "Kamar Tidur"}
                          </span>
                          {item.riskLevel === "HIGH" && (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#FEE2E2] text-[#991B1B] text-[13px] font-bold">
                              Prioritas Tinggi
                            </span>
                          )}
                          {item.timeEstimate && (
                            <span className="text-[14px] text-[#474553]">
                              &bull; Estimasi {item.timeEstimate}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          data-voice-skip-auto="true"
                          onClick={() =>
                            speakText(
                              `${item.zone === "TERAS" ? "Area Teras dan Pintu" : "Area Kamar Tidur"}. ${item.label}. ${item.detail || ""}. ${item.mitigation ? "Saran perbaikan: " + item.mitigation : ""}`
                            )
                          }
                          aria-label={`Bacakan temuan ${item.label}`}
                          className="min-h-[40px] px-3 rounded-full border border-[#166534] bg-[#ECF7EE] text-[#166534] font-bold text-[14px] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <MaterialIcon name="volume_up" className="text-[18px]" />
                          <span>Bacakan</span>
                        </button>
                      </div>

                      <div className="space-y-1">
                        <p className="text-[18px] font-bold text-[#1C1A27] leading-snug">
                          {item.label}
                        </p>
                        {item.detail && item.detail !== item.label && (
                          <p className="text-[17px] text-[#474553] leading-snug">
                            {item.detail}
                          </p>
                        )}
                        {item.mitigation && (
                          <p className="text-[16px] text-[#166534] bg-[#ECF7EE] border border-[#B7E0C0] rounded-[12px] px-3 py-2 mt-1.5 font-semibold leading-snug">
                            Saran perbaikan: {item.mitigation}
                          </p>
                        )}
                        {item.adaptiveTip && (
                          <p className="text-[15px] text-[#4330AB] bg-white border border-[#C9C4D5] rounded-[12px] px-3 py-2 mt-1.5 font-semibold leading-snug">
                            Penyesuaian ({profileMeta.label}): {item.adaptiveTip}
                          </p>
                        )}
                      </div>

                      {/* 2 Tombol Besar Warga-able: Benar Ada & Tidak Ada */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        <button
                          type="button"
                          aria-pressed={item.checked}
                          onClick={() => handleSetFindingConfirmed(idx, true)}
                          className={`min-h-[48px] px-4 rounded-full border-2 font-bold text-[16px] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                            item.checked
                              ? "bg-[#4330AB] border-[#4330AB] text-white"
                              : "bg-white border-[#4330AB] text-[#4330AB] hover:bg-[#F1EEFF]"
                          }`}
                        >
                          <MaterialIcon name="check_circle" className="text-[20px]" />
                          <span>Benar Ada</span>
                        </button>
                        <button
                          type="button"
                          aria-pressed={!item.checked}
                          onClick={() => handleSetFindingConfirmed(idx, false)}
                          className={`min-h-[48px] px-4 rounded-full border-2 font-bold text-[16px] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                            !item.checked
                              ? "bg-[#166534] border-[#166534] text-white"
                              : "bg-white border-[#C9C4D5] text-[#474553] hover:bg-[#FBFBFB]"
                          }`}
                        >
                          <MaterialIcon name="cancel" className="text-[20px]" />
                          <span>Tidak Ada</span>
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            {/* SOP ADAPTIF KHUSUS DIFABEL / LANSIA */}
            {result.adaptiveSop.length > 0 && (
              <section
                aria-labelledby="sop-adaptif-heading"
                className="bg-white rounded-[20px] border border-[#E4E2F2] p-6 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2
                      id="sop-adaptif-heading"
                      className="text-[22px] font-bold text-[#1C1A27]"
                    >
                      SOP Evakuasi Khusus ({profileMeta.label})
                    </h2>
                    <p className="text-[16px] text-[#474553]">
                      Panduan keselamatan tambahan sesuai kondisi penghuni di
                      rumah Anda.
                    </p>
                  </div>
                  <button
                    type="button"
                    data-voice-skip-auto="true"
                    onClick={() =>
                      speakText(
                        `Panduan evakuasi khusus untuk ${profileMeta.label}. ${result.adaptiveSop.join(". ")}`
                      )
                    }
                    className="min-h-[48px] px-4 rounded-full border-2 border-[#166534] bg-[#ECF7EE] hover:bg-[#dcf2e1] text-[#166534] font-bold text-[15px] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <MaterialIcon name="volume_up" className="text-[20px]" />
                    <span>Bacakan SOP</span>
                  </button>
                </div>

                <ul className="space-y-2.5 list-none p-0 m-0">
                  {result.adaptiveSop.map((sop, idx) => (
                    <li
                      key={idx}
                      className="p-3.5 rounded-[14px] bg-[#F1EEFF]/50 border border-[#E4E2F2] flex items-start gap-3"
                    >
                      <MaterialIcon
                        name="verified_user"
                        className="text-[22px] text-[#4330AB] shrink-0 mt-0.5"
                      />
                      <span className="text-[17px] text-[#1C1A27] leading-snug">
                        {sop}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {result.priorityActions.length > 0 && (
              <section
                aria-labelledby="saran-prioritas-heading"
                className="bg-white rounded-[20px] border border-[#E4E2F2] p-6 space-y-3"
              >
                <h2
                  id="saran-prioritas-heading"
                  className="text-[22px] font-bold text-[#1C1A27]"
                >
                  3 Langkah Perbaikan Prioritas
                </h2>
                {result.personalMessage && (
                  <p className="text-[18px] text-[#474553]">
                    {result.personalMessage}
                  </p>
                )}
                <ol className="space-y-2.5 list-none p-0 m-0">
                  {result.priorityActions.map((step, i) => (
                    <li
                      key={i}
                      className="p-3.5 rounded-[14px] bg-[#FBFBFB] border border-[#E4E2F2] flex items-start gap-3"
                    >
                      <span className="w-8 h-8 rounded-full bg-[#4330AB] text-white font-bold text-[15px] grid place-items-center shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      <span className="text-[18px] text-[#1C1A27] leading-snug">
                        {step}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {household?.familyCode && (
              <ShareFamilyAccessCard
                familyCode={household.familyCode}
                familyName={household.familyName}
                streetAddress={household.streetAddress}
                rtCode={household.rtCode}
                hasPin={Boolean(household.hasPin)}
              />
            )}

            {formError && (
              <div
                role="alert"
                className="p-4 rounded-[16px] bg-[#FEE2E2] border-2 border-[#DC2626] text-[#991B1B] font-bold text-[18px]"
              >
                {formError}
              </div>
            )}

            {saveMessage && (
              <div
                role="status"
                className="p-4 rounded-[16px] bg-[#ECF7EE] border-2 border-[#166534] text-[#166534] font-bold text-[18px] space-y-3"
              >
                <p>{saveMessage}</p>
                <Link
                  href="/warga/panduan"
                  className="inline-flex items-center justify-center min-h-[56px] px-6 rounded-full bg-[#166534] text-white font-bold text-[18px] focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px]"
                >
                  Buka Panduan Perbaikan
                </Link>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleSaveVerification}
                aria-disabled={savingVerification}
                className="min-h-[56px] px-6 rounded-full bg-[#A21CAD] hover:bg-[#7E008A] text-white font-bold text-[18px] cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px]"
              >
                {savingVerification
                  ? "Menyimpan Verifikasi…"
                  : result.saved
                  ? "Verifikasi Tersimpan"
                  : "Simpan Verifikasi"}
              </button>

              <button
                type="button"
                onClick={handleRetake}
                className="min-h-[56px] px-6 rounded-full border-2 border-[#4330AB] bg-white hover:bg-[#F1EEFF] text-[#4330AB] font-bold text-[18px] cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px]"
              >
                Foto Ulang
              </button>
            </div>
          </div>
        ) : (
          /* LAYAR UNGGAH 2 ZONA BERURUTAN */
          <div className="space-y-6">
            <input
              ref={kamarCameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => handleSelectFile("kamar", e)}
              className="sr-only"
              aria-label="Ambil foto kamar tidur dengan kamera"
            />
            <input
              ref={kamarGalleryRef}
              type="file"
              accept="image/*"
              onChange={(e) => handleSelectFile("kamar", e)}
              className="sr-only"
              aria-label="Pilih foto kamar tidur dari galeri"
            />
            <input
              ref={terasCameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => handleSelectFile("teras", e)}
              className="sr-only"
              aria-label="Ambil foto teras, pintu dan gang dengan kamera"
            />
            <input
              ref={terasGalleryRef}
              type="file"
              accept="image/*"
              onChange={(e) => handleSelectFile("teras", e)}
              className="sr-only"
              aria-label="Pilih foto teras, pintu dan gang dari galeri"
            />

            {/* ZONA 1: KAMAR TIDUR */}
            <section
              ref={zone1Ref}
              aria-labelledby="zona-1-heading"
              data-voice-section="Zona 1, Kamar Tidur. Ambil atau pilih foto posisi tempat tidur, lemari tinggi, dan jalan menuju pintu kamar."
              className={`bg-white rounded-[20px] border-2 p-5 sm:p-6 space-y-4 ${
                missingZone === "kamar" || kamarError
                  ? "border-[#DC2626]"
                  : "border-[#E4E2F2]"
              }`}
            >
              <div className="space-y-1">
                <h2
                  id="zona-1-heading"
                  className="text-[22px] font-bold text-[#1C1A27]"
                >
                  1. Kamar Tidur
                </h2>
                <p className="text-[18px] text-[#474553]">
                  Foto posisi tempat tidur, lemari tinggi, dan jalan menuju
                  pintu kamar.
                </p>
              </div>

              {kamarPhoto ? (
                <div className="space-y-4">
                  <div className="w-full aspect-[4/3] rounded-[16px] overflow-hidden border border-[#E4E2F2] bg-[#F1EEFF]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={kamarPhoto.previewUrl}
                      alt="Pratinjau foto Kamar Tidur yang akan diperiksa"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => kamarGalleryRef.current?.click()}
                      className="min-h-[56px] px-5 rounded-full border-2 border-[#4330AB] bg-white hover:bg-[#F1EEFF] text-[#4330AB] font-bold text-[18px] inline-flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px]"
                    >
                      <MaterialIcon
                        name="photo_library"
                        className="text-[22px]"
                      />
                      <span>Ganti Foto</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemovePhoto("kamar")}
                      className="min-h-[56px] px-5 rounded-full border-2 border-[#DC2626] bg-white hover:bg-[#FEE2E2] text-[#991B1B] font-bold text-[18px] inline-flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px]"
                    >
                      <MaterialIcon name="delete" className="text-[22px]" />
                      <span>Hapus Foto</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    data-voice-label="Tombol Ambil Foto Kamar Tidur menggunakan kamera HP"
                    onClick={() => kamarCameraRef.current?.click()}
                    className="min-h-[56px] px-5 rounded-full bg-[#4330AB] hover:bg-[#312C68] text-white font-bold text-[18px] inline-flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px]"
                  >
                    <MaterialIcon name="photo_camera" className="text-[22px]" />
                    <span>Ambil Foto</span>
                  </button>
                  <button
                    type="button"
                    data-voice-label="Tombol Pilih Foto Kamar Tidur dari Galeri"
                    onClick={() => kamarGalleryRef.current?.click()}
                    className="min-h-[56px] px-5 rounded-full border-2 border-[#4330AB] bg-white hover:bg-[#F1EEFF] text-[#4330AB] font-bold text-[18px] inline-flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px]"
                  >
                    <MaterialIcon
                      name="photo_library"
                      className="text-[22px]"
                    />
                    <span>Pilih dari Galeri</span>
                  </button>
                </div>
              )}

              {kamarError && (
                <p
                  role="alert"
                  className="p-3.5 rounded-[14px] bg-[#FEE2E2] border border-[#DC2626] text-[#991B1B] font-bold text-[18px]"
                >
                  {kamarError}
                </p>
              )}
            </section>

            {/* ZONA 2: TERAS, PINTU & GANG */}
            <section
              ref={zone2Ref}
              aria-labelledby="zona-2-heading"
              data-voice-section="Zona 2, Teras, Pintu dan Gang. Ambil atau pilih foto pintu keluar rumah, undakan teras, dan lebar jalan gang."
              className={`bg-white rounded-[20px] border-2 p-5 sm:p-6 space-y-4 ${
                missingZone === "teras" || terasError
                  ? "border-[#DC2626]"
                  : "border-[#E4E2F2]"
              }`}
            >
              <div className="space-y-1">
                <h2
                  id="zona-2-heading"
                  className="text-[22px] font-bold text-[#1C1A27]"
                >
                  2. Teras, Pintu &amp; Gang
                </h2>
                <p className="text-[18px] text-[#474553]">
                  Foto pintu keluar rumah, undakan teras, dan lebar jalan gang
                  depan rumah.
                </p>
              </div>

              {terasPhoto ? (
                <div className="space-y-4">
                  <div className="w-full aspect-[4/3] rounded-[16px] overflow-hidden border border-[#E4E2F2] bg-[#F1EEFF]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={terasPhoto.previewUrl}
                      alt="Pratinjau foto Teras, Pintu, dan Gang yang akan diperiksa"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => terasGalleryRef.current?.click()}
                      className="min-h-[56px] px-5 rounded-full border-2 border-[#4330AB] bg-white hover:bg-[#F1EEFF] text-[#4330AB] font-bold text-[18px] inline-flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px]"
                    >
                      <MaterialIcon
                        name="photo_library"
                        className="text-[22px]"
                      />
                      <span>Ganti Foto</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemovePhoto("teras")}
                      className="min-h-[56px] px-5 rounded-full border-2 border-[#DC2626] bg-white hover:bg-[#FEE2E2] text-[#991B1B] font-bold text-[18px] inline-flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px]"
                    >
                      <MaterialIcon name="delete" className="text-[22px]" />
                      <span>Hapus Foto</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    data-voice-label="Tombol Ambil Foto Teras, Pintu dan Gang menggunakan kamera HP"
                    onClick={() => terasCameraRef.current?.click()}
                    className="min-h-[56px] px-5 rounded-full bg-[#4330AB] hover:bg-[#312C68] text-white font-bold text-[18px] inline-flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px]"
                  >
                    <MaterialIcon name="photo_camera" className="text-[22px]" />
                    <span>Ambil Foto</span>
                  </button>
                  <button
                    type="button"
                    data-voice-label="Tombol Pilih Foto Teras, Pintu dan Gang dari Galeri"
                    onClick={() => terasGalleryRef.current?.click()}
                    className="min-h-[56px] px-5 rounded-full border-2 border-[#4330AB] bg-white hover:bg-[#F1EEFF] text-[#4330AB] font-bold text-[18px] inline-flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px]"
                  >
                    <MaterialIcon
                      name="photo_library"
                      className="text-[22px]"
                    />
                    <span>Pilih dari Galeri</span>
                  </button>
                </div>
              )}

              {terasError && (
                <p
                  role="alert"
                  className="p-3.5 rounded-[14px] bg-[#FEE2E2] border border-[#DC2626] text-[#991B1B] font-bold text-[18px]"
                >
                  {terasError}
                </p>
              )}
            </section>

            {/* Penghitung Foto + Jaminan Privasi + Tombol Periksa Foto */}
            <section
              data-voice-section={`Bagian Kelengkapan Foto dan Kirim. Saat ini ${photoCount} dari 2 foto siap diperiksa. Foto akan dihapus otomatis setelah diperiksa.`}
              className="bg-white rounded-[20px] border border-[#E4E2F2] p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-[18px] font-bold text-[#1C1A27]">
                  Kelengkapan Foto
                </span>
                <span className="px-3.5 py-1 rounded-full bg-[#F1EEFF] text-[#4330AB] font-bold text-[18px] tabular-nums">
                  {photoCount} dari 2 foto
                </span>
              </div>

              <p className="p-4 rounded-[16px] bg-[#ECF7EE] border border-[#B7E0C0] text-[#166534] font-semibold text-[18px] flex items-start gap-2.5">
                <MaterialIcon
                  name="verified_user"
                  className="text-[22px] shrink-0 mt-1"
                />
                <span>
                  Foto hanya ada di HP Anda sampai Anda mengetuk Periksa Foto,
                  lalu dihapus otomatis.
                </span>
              </p>

              {formError && (
                <div
                  role="alert"
                  className="p-4 rounded-[16px] bg-[#FEE2E2] border-2 border-[#DC2626] text-[#991B1B] font-bold text-[18px]"
                >
                  {formError}
                </div>
              )}

              {isSubmitting && (
                <p
                  role="status"
                  aria-live="polite"
                  className="p-4 rounded-[16px] bg-[#F1EEFF] border border-[#4330AB] text-[#4330AB] font-bold text-[18px] text-center"
                >
                  Sedang memeriksa…
                </p>
              )}

              <button
                type="button"
                onClick={handleSubmitPhotos}
                aria-disabled={photoCount < 2 || isSubmitting}
                className={`w-full min-h-[56px] px-6 rounded-full font-bold text-[18px] cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px] ${
                  photoCount === 2 && !isSubmitting
                    ? "bg-[#A21CAD] hover:bg-[#7E008A] text-white"
                    : "bg-[#E4DFFF] text-[#4330AB]"
                }`}
              >
                {isSubmitting ? "Sedang memeriksa…" : "Periksa Foto"}
              </button>
            </section>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
