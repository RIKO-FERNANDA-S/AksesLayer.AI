// components/warga/FullScreenEvacuationMode.tsx
"use client";

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { MaterialIcon } from "@/components/dashboard/MaterialIcon";
import { useEmergency } from "@/contexts/EmergencyContext";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { getDisabilityProfileMeta } from "@/lib/disability-profile";
import { readLocalSession } from "@/lib/local-session";
import { sendSystemNotification } from "@/lib/notifications";
import {
  enqueueOfflineAction,
  flushOfflineActionQueue,
  useOfflineActionQueue,
} from "@/lib/offline-queue";
import { speakText, stopSpeaking } from "@/lib/speech";

const OFFLINE_CACHE_KEY = "kawal_ai_household_offline_cache_v2";
const ADAPTIVE_SOP_CACHE_KEY = "sikawal_adaptive_sop_cache_v1";

const DEFAULT_EVAC_FALLBACK_MESSAGE =
  "Tetap tenang. Ikuti 3 langkah evakuasi aman keluarga Anda di bawah ini menuju titik kumpul terdekat.";

interface CachedEvacHousehold {
  familyCode?: string;
  familyName?: string;
  streetAddress?: string;
  rtCode?: string;
  vulnerabilityType?: string;
  sopSteps?: string[];
}

const EMPTY_CACHE: CachedEvacHousehold = {};
let lastCacheRawCombined: string | null = null;
let cachedParsed: CachedEvacHousehold = EMPTY_CACHE;

function subscribeCache(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (
      e.key === null ||
      e.key === OFFLINE_CACHE_KEY ||
      e.key === ADAPTIVE_SOP_CACHE_KEY
    ) {
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

function getCacheSnapshot(): CachedEvacHousehold {
  if (typeof window === "undefined") return EMPTY_CACHE;
  try {
    const rawCache = window.localStorage.getItem(OFFLINE_CACHE_KEY) || "";
    const rawSop = window.localStorage.getItem(ADAPTIVE_SOP_CACHE_KEY) || "";
    const combined = `${rawCache}||${rawSop}`;
    if (!rawCache && !rawSop) return EMPTY_CACHE;
    if (combined === lastCacheRawCombined) return cachedParsed;

    const parsedCache = rawCache ? JSON.parse(rawCache) : null;
    const parsedSop = rawSop ? (JSON.parse(rawSop) as string[]) : undefined;
    lastCacheRawCombined = combined;
    cachedParsed = {
      familyCode: parsedCache?.household?.familyCode,
      familyName: parsedCache?.household?.familyName,
      streetAddress: parsedCache?.household?.streetAddress,
      rtCode: parsedCache?.household?.rtCode,
      vulnerabilityType: parsedCache?.household?.vulnerabilityType,
      sopSteps: Array.isArray(parsedSop) ? parsedSop : undefined,
    };
    return cachedParsed;
  } catch {
    return EMPTY_CACHE;
  }
}

function getServerCacheSnapshot(): CachedEvacHousehold {
  return EMPTY_CACHE;
}

export function FullScreenEvacuationMode() {
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const router = useRouter();

  const { emergency, hydrated, setCitizenCheckin, getCitizenCheckin } =
    useEmergency();
  const { isOnline } = useNetworkStatus();
  const queue = useOfflineActionQueue();
  const cached = useSyncExternalStore(
    subscribeCache,
    getCacheSnapshot,
    getServerCacheSnapshot
  );

  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [speakingActive, setSpeakingActive] = useState(false);

  const lastTriggeredAlertRef = useRef<string | null>(null);

  const isEvacQueryParam = searchParams.get("mode") === "evakuasi";
  const isWargaRoute =
    pathname.startsWith("/warga") || pathname.startsWith("/sandbox");
  const isEmergencyActive = emergency.status !== "idle";

  const activeTriggerKey = isEmergencyActive
    ? emergency.triggeredAt || emergency.status
    : isEvacQueryParam
      ? "query-evakuasi"
      : null;

  const isVisible =
    hydrated &&
    Boolean(activeTriggerKey) &&
    (isEvacQueryParam || (isWargaRoute && isEmergencyActive)) &&
    dismissedKey !== activeTriggerKey;

  // Putar getaran aman & kirim notifikasi SW saat status darurat baru aktif di Mode Warga
  useEffect(() => {
    if (!hydrated || !isEmergencyActive) return;
    const key = emergency.triggeredAt || emergency.status;
    if (lastTriggeredAlertRef.current === key) return;
    lastTriggeredAlertRef.current = key;

    try {
      if (
        typeof navigator !== "undefined" &&
        typeof navigator.vibrate === "function"
      ) {
        navigator.vibrate([300, 150, 300]);
      }
    } catch {
      // Abaikan jika browser tidak mendukung Vibration API
    }

    if (isWargaRoute) {
      const notifTitle =
        emergency.status === "bmkg_auto"
          ? "SIKAWAL: Peringatan Dini BMKG Aktif"
          : "SIKAWAL: Peringatan Darurat RT Aktif";
      void sendSystemNotification(
        notifTitle,
        emergency.message || DEFAULT_EVAC_FALLBACK_MESSAGE
      );
    }
  }, [
    hydrated,
    isEmergencyActive,
    isWargaRoute,
    emergency.status,
    emergency.triggeredAt,
    emergency.message,
  ]);

  // Kunci scroll halaman di belakang overlay saat Full-Screen Evakuasi aktif
  useEffect(() => {
    if (!isVisible || typeof document === "undefined") return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isVisible]);

  // Sinkronisasi otomatis antrean aksi luring saat internet kembali aktif
  useEffect(() => {
    const hasPendingCheckin = queue.some((q) => q.type === "EMERGENCY_CHECKIN");
    if (!isOnline || !hasPendingCheckin) return;

    let active = true;
    void flushOfflineActionQueue({
      onCheckinSynced: (code, status, addr) => {
        setCitizenCheckin(code, status, addr);
      },
    }).then((synced) => {
      if (active && synced > 0) {
        setSyncNotice("Data luring berhasil tersinkronisasi");
      }
    });

    return () => {
      active = false;
    };
  }, [isOnline, queue, setCitizenCheckin]);

  const effectiveCode = cached.familyCode || "KWL-8X9P2";
  const effectiveName = cached.familyName || "";
  const effectiveAddress = cached.streetAddress || "Jl. Ketintang Baru";
  const effectiveRt = cached.rtCode || "RT05-RW02";
  const effectiveVuln = cached.vulnerabilityType || "LANSIA";

  const profileMeta = useMemo(
    () => getDisabilityProfileMeta(effectiveVuln),
    [effectiveVuln]
  );

  const sopSteps = useMemo(() => {
    if (cached.sopSteps && cached.sopSteps.length > 0) {
      return cached.sopSteps.slice(0, 3);
    }
    return profileMeta.baseAdaptiveSop.slice(0, 3);
  }, [cached.sopSteps, profileMeta.baseAdaptiveSop]);

  if (!isVisible) {
    return null;
  }

  const checkinStatus = getCitizenCheckin(effectiveCode);
  const hasQueuedCheckin = queue.some((q) => q.type === "EMERGENCY_CHECKIN");

  const sourceTitle =
    emergency.status === "bmkg_auto"
      ? "PERINGATAN DINI BMKG (OTOMATIS)"
      : emergency.status === "rt_manual"
        ? `PERINGATAN DARURAT ADMIN RT (${effectiveRt})`
        : "MODE FOKUS EVAKUASI DARURAT";

  const warningMessage = emergency.message || DEFAULT_EVAC_FALLBACK_MESSAGE;

  const speechInstruction = [
    sourceTitle,
    warningMessage,
    `Tiga langkah evakuasi aman untuk profil ${profileMeta.label}:`,
    ...sopSteps.map((step, i) => `Langkah ${i + 1}: ${step}`),
  ].join(". ");

  const handlePlayGuidance = () => {
    const started = speakText(speechInstruction);
    setSpeakingActive(started);
  };

  const handleStopGuidance = () => {
    stopSpeaking();
    setSpeakingActive(false);
  };

  const handleCheckin = (status: "BUTUH_BANTUAN" | "AMAN") => {
    setSyncNotice(null);
    setCitizenCheckin(effectiveCode, status, effectiveAddress);
    if (!isOnline) {
      enqueueOfflineAction({
        type: "EMERGENCY_CHECKIN",
        familyCode: effectiveCode,
        status,
        streetAddress: effectiveAddress,
      });
    }
  };

  const handleExitEmergencyScreen = () => {
    stopSpeaking();
    setSpeakingActive(false);
    setDismissedKey(activeTriggerKey);

    if (isEvacQueryParam && typeof window !== "undefined") {
      if (pathname === "/") {
        const localSession = readLocalSession();
        if (localSession?.redirectTo) {
          if (isOnline) {
            router.replace(localSession.redirectTo);
          } else {
            window.location.replace(localSession.redirectTo);
          }
          return;
        }
      }
      window.history.replaceState({}, "", pathname);
    }
  };

  const smsStatusLabel =
    checkinStatus === "AMAN" ? "SUDAH AMAN" : "BUTUH BANTUAN EVAKUASI SEGERA";

  const smsBody = [
    `[DARURAT SIKAWAL - ${smsStatusLabel}]`,
    `Nama/Kode Rumah: ${effectiveName ? `${effectiveName} (${effectiveCode})` : effectiveCode}`,
    `Profil Kerentanan: ${profileMeta.label}`,
    `Sumber Peringatan: ${sourceTitle}`,
    `Alamat: ${effectiveAddress} (${effectiveRt})`,
    `Instruksi Relawan: ${profileMeta.volunteerDispatchNote}`,
  ].join("\n");

  const smsHref = `sms:?body=${encodeURIComponent(smsBody)}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="fullscreen-evac-heading"
      className="fixed inset-0 z-[9999] overflow-y-auto bg-[#7F1D1D] text-white"
      style={{ fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}
    >
      <div className="min-h-full max-w-[760px] mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col justify-between gap-6">
        <div className="space-y-6">
          {/* 1. HEADER PERINGATAN (Diam, Kontras Tinggi, Aman Epilepsi WCAG) */}
          <header className="rounded-[24px] border-4 border-[#FEF08A] bg-[#991B1B] p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FEF08A] text-[#111827] text-[14px] font-extrabold uppercase tracking-wide">
                <MaterialIcon name="campaign" className="text-[20px]" />
                <span>{sourceTitle}</span>
              </span>

              {!isOnline && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#111827] border border-[#FEF08A] text-[#FEF08A] text-[13px] font-bold">
                  <MaterialIcon name="wifi_off" className="text-[16px]" />
                  <span>Mode Luring</span>
                </span>
              )}
            </div>

            <div className="flex items-start gap-3.5">
              <span className="w-14 h-14 rounded-[16px] bg-[#FEF08A] text-[#111827] grid place-items-center shrink-0">
                <MaterialIcon name="warning" className="text-[34px]" />
              </span>
              <div className="space-y-1.5">
                <h1
                  id="fullscreen-evac-heading"
                  className="text-[28px] sm:text-[34px] font-extrabold leading-[1.15] text-white"
                >
                  Segera Lakukan Evakuasi Aman
                </h1>
                <p className="text-[19px] sm:text-[21px] font-bold leading-snug text-[#FEF08A]">
                  {warningMessage}
                </p>
              </div>
            </div>
          </header>

          {/* 2. TOMBOL BESAR SUARA (TTS id-ID + STOP) */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <button
              type="button"
              data-voice-skip-auto="true"
              onClick={handlePlayGuidance}
              className="sm:col-span-8 min-h-[60px] px-6 rounded-full bg-[#FEF08A] hover:bg-[#FDE047] text-[#111827] border-4 border-white font-extrabold text-[19px] inline-flex items-center justify-center gap-2.5 cursor-pointer shadow-md focus-visible:outline-[4px] focus-visible:outline-white focus-visible:outline-offset-[3px]"
            >
              <MaterialIcon name="volume_up" className="text-[28px] shrink-0" />
              <span>Bacakan Panduan (Suara)</span>
            </button>

            <button
              type="button"
              data-voice-skip-auto="true"
              onClick={handleStopGuidance}
              aria-label="Hentikan pembacaan suara panduan darurat"
              className="sm:col-span-4 min-h-[60px] px-5 rounded-full bg-[#111827] hover:bg-black text-white border-2 border-[#FEF08A] font-extrabold text-[17px] inline-flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-[4px] focus-visible:outline-[#FEF08A] focus-visible:outline-offset-[3px]"
            >
              <MaterialIcon name="stop_circle" className="text-[24px] shrink-0" />
              <span>{speakingActive ? "Hentikan Suara" : "Stop Suara"}</span>
            </button>
          </div>

          {/* 3. 3 LANGKAH EVAKUASI ADAPTIF DARI CACHE LOKAL */}
          <section
            aria-label="3 Langkah Evakuasi Adaptif"
            className="rounded-[24px] bg-white text-[#111827] border-4 border-[#111827] p-5 sm:p-6 space-y-4 shadow-xl"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[22px] sm:text-[24px] font-extrabold text-[#111827]">
                3 Langkah Evakuasi ({profileMeta.label})
              </h2>
              <span className="px-3.5 py-1 rounded-full bg-[#ECF7EE] border border-[#166534] text-[#166534] text-[13px] font-extrabold">
                Siap Tanpa Sinyal
              </span>
            </div>

            <ol className="space-y-3 list-none p-0 m-0">
              {sopSteps.map((step, idx) => (
                <li
                  key={idx}
                  className="p-4 rounded-[16px] bg-[#FAF9F6] border-2 border-[#C9C4D5] flex items-start gap-3.5"
                >
                  <span className="w-10 h-10 rounded-full bg-[#991B1B] text-white font-extrabold text-[18px] grid place-items-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="text-[19px] sm:text-[20px] font-bold text-[#111827] leading-snug">
                    {step}
                  </span>
                </li>
              ))}
            </ol>
          </section>

          {/* Status Check-In Terkini & Sinkronisasi */}
          {checkinStatus !== "BELUM_LAPOR" && (
            <div
              role="status"
              className={`p-4 sm:p-5 rounded-[20px] border-4 font-extrabold text-[18px] space-y-2.5 ${
                checkinStatus === "BUTUH_BANTUAN"
                  ? "bg-[#FEF08A] border-white text-[#111827]"
                  : "bg-[#ECF7EE] border-[#166534] text-[#166534]"
              }`}
            >
              <div className="flex items-center gap-3">
                <MaterialIcon
                  name={
                    checkinStatus === "BUTUH_BANTUAN" ? "sos" : "check_circle"
                  }
                  className="text-[28px] shrink-0"
                />
                <span>
                  {checkinStatus === "BUTUH_BANTUAN"
                    ? "Permintaan bantuan Anda SUDAH TERCATAT! Tetap tenang di lokasi paling aman menunggu relawan."
                    : "Status Anda tercatat AMAN di Posko RT."}
                </span>
              </div>

              {hasQueuedCheckin && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#D97706] text-[#92400E] text-[13px] font-bold">
                  <MaterialIcon name="schedule_send" className="text-[16px]" />
                  <span>
                    Tersimpan di perangkat (menunggu sinyal untuk kirim otomatis)
                  </span>
                </span>
              )}
            </div>
          )}

          {syncNotice && (
            <div
              role="status"
              className="p-4 rounded-[16px] bg-[#ECF7EE] border-2 border-white text-[#166534] font-bold text-[16px] flex items-center gap-2"
            >
              <MaterialIcon name="cloud_done" className="text-[22px] shrink-0" />
              <span>{syncNotice}</span>
            </div>
          )}
        </div>

        {/* 4. 2 TOMBOL AKSI UTAMA (min-h-[60px]) + SMS CADANGAN + KELUAR SAAT AMAN */}
        <footer className="space-y-3 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => handleCheckin("BUTUH_BANTUAN")}
              className="min-h-[60px] px-6 rounded-full bg-[#FEF08A] hover:bg-[#FDE047] text-[#111827] border-4 border-white font-extrabold text-[19px] inline-flex items-center justify-center gap-2.5 cursor-pointer shadow-lg focus-visible:outline-[4px] focus-visible:outline-[#FEF08A] focus-visible:outline-offset-[3px]"
            >
              <MaterialIcon name="sos" className="text-[26px]" />
              <span>SAYA BUTUH BANTUAN</span>
            </button>

            <button
              type="button"
              onClick={() => handleCheckin("AMAN")}
              className="min-h-[60px] px-6 rounded-full bg-[#166534] hover:bg-[#14532D] text-white border-4 border-white font-extrabold text-[19px] inline-flex items-center justify-center gap-2.5 cursor-pointer shadow-lg focus-visible:outline-[4px] focus-visible:outline-white focus-visible:outline-offset-[3px]"
            >
              <MaterialIcon name="check_circle" className="text-[26px]" />
              <span>SAYA SUDAH AMAN</span>
            </button>
          </div>

          <a
            href={smsHref}
            className="w-full min-h-[56px] px-5 rounded-full bg-[#450A0A] hover:bg-[#2E0707] border-2 border-[#FEF08A] text-[#FEF08A] font-extrabold text-[16px] inline-flex items-center justify-center gap-2 focus-visible:outline-[3px] focus-visible:outline-[#FEF08A] focus-visible:outline-offset-[3px]"
          >
            <MaterialIcon name="sms" className="text-[22px]" />
            <span>Kirim SMS Darurat (Cadangan Tanpa Internet)</span>
          </a>

          {checkinStatus === "AMAN" && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={handleExitEmergencyScreen}
                className="min-h-[44px] px-5 rounded-full bg-white/15 hover:bg-white/25 border border-white/60 text-white font-bold text-[14px] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <MaterialIcon name="close_fullscreen" className="text-[18px]" />
                <span>Keluar dari Layar Darurat</span>
              </button>
            </div>
          )}
        </footer>
      </div>
    </div>
  );
}
