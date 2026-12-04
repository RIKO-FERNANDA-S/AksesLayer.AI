// components/warga/EmergencyActiveBanner.tsx
"use client";

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { MaterialIcon } from "@/components/dashboard/MaterialIcon";
import { useEmergency } from "@/contexts/EmergencyContext";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { getDisabilityProfileMeta } from "@/lib/disability-profile";
import { showSystemEmergencyNotification } from "@/lib/notifications";
import {
  enqueueOfflineAction,
  flushOfflineActionQueue,
  useOfflineActionQueue,
} from "@/lib/offline-queue";
import { speakText } from "@/lib/speech";

const OFFLINE_CACHE_KEY = "kawal_ai_household_offline_cache_v2";
const ADAPTIVE_SOP_CACHE_KEY = "sikawal_adaptive_sop_cache_v1";

interface CachedOfflineHousehold {
  familyCode?: string;
  familyName?: string;
  streetAddress?: string;
  rtCode?: string;
  vulnerabilityType?: string;
  sopSteps?: string[];
}

const EMPTY_CACHE: CachedOfflineHousehold = {};
let lastCacheKeyCombined: string | null = null;
let cachedOfflineParsed: CachedOfflineHousehold = EMPTY_CACHE;

function getOfflineCacheSnapshot(): CachedOfflineHousehold {
  if (typeof window === "undefined") return EMPTY_CACHE;
  try {
    const rawCache = window.localStorage.getItem(OFFLINE_CACHE_KEY) || "";
    const rawSop = window.localStorage.getItem(ADAPTIVE_SOP_CACHE_KEY) || "";
    const combined = `${rawCache}||${rawSop}`;
    if (!rawCache && !rawSop) return EMPTY_CACHE;
    if (combined === lastCacheKeyCombined) return cachedOfflineParsed;

    const parsedCache = rawCache ? JSON.parse(rawCache) : null;
    const parsedSop = rawSop ? (JSON.parse(rawSop) as string[]) : undefined;
    lastCacheKeyCombined = combined;
    cachedOfflineParsed = {
      familyCode: parsedCache?.household?.familyCode,
      familyName: parsedCache?.household?.familyName,
      streetAddress: parsedCache?.household?.streetAddress,
      rtCode: parsedCache?.household?.rtCode,
      vulnerabilityType: parsedCache?.household?.vulnerabilityType,
      sopSteps: Array.isArray(parsedSop) ? parsedSop : undefined,
    };
    return cachedOfflineParsed;
  } catch {
    return EMPTY_CACHE;
  }
}

function getServerOfflineCacheSnapshot(): CachedOfflineHousehold {
  return EMPTY_CACHE;
}

function subscribeOfflineCache(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === OFFLINE_CACHE_KEY || e.key === ADAPTIVE_SOP_CACHE_KEY) {
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

interface EmergencyActiveBannerProps {
  familyCode?: string;
  familyName?: string;
  streetAddress?: string;
  rtCode?: string;
  vulnerabilityType?: string;
  adaptiveSop?: string[];
}

export function saveAdaptiveSopOfflineCache(steps: string[]): void {
  if (typeof window === "undefined" || !steps.length) return;
  try {
    window.localStorage.setItem(
      ADAPTIVE_SOP_CACHE_KEY,
      JSON.stringify(steps.slice(0, 3))
    );
  } catch {
    // Ignore storage error
  }
}

export function EmergencyActiveBanner({
  familyCode,
  familyName,
  streetAddress,
  rtCode,
  vulnerabilityType,
  adaptiveSop,
}: EmergencyActiveBannerProps) {
  const { emergency, hydrated, setCitizenCheckin, getCitizenCheckin } =
    useEmergency();
  const { isOnline } = useNetworkStatus();
  const queue = useOfflineActionQueue();
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const cachedHousehold = useSyncExternalStore(
    subscribeOfflineCache,
    getOfflineCacheSnapshot,
    getServerOfflineCacheSnapshot
  );
  const lastTriggeredKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!hydrated || emergency.status === "idle") return;
    const triggerKey = emergency.triggeredAt || emergency.status;
    if (lastTriggeredKeyRef.current === triggerKey) return;
    lastTriggeredKeyRef.current = triggerKey;

    try {
      if (
        typeof navigator !== "undefined" &&
        typeof navigator.vibrate === "function"
      ) {
        navigator.vibrate([300, 150, 300]);
      }
    } catch {
      // Ignore vibration API error on unsupported browsers
    }

    const notifTitle =
      emergency.status === "bmkg_auto"
        ? "SIKAWAL: Peringatan Dini BMKG Aktif"
        : "SIKAWAL: Peringatan Darurat RT Aktif";
    void showSystemEmergencyNotification(notifTitle, emergency.message);
  }, [hydrated, emergency.status, emergency.triggeredAt, emergency.message]);

  // Sinkronkan antrean check-in offline otomatis saat koneksi kembali online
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

  const effectiveCode =
    familyCode || cachedHousehold.familyCode || "KWL-8X9P2";
  const effectiveName = familyName || cachedHousehold.familyName || "";
  const effectiveAddress =
    streetAddress || cachedHousehold.streetAddress || "Jl. Ketintang Baru";
  const effectiveRt = rtCode || cachedHousehold.rtCode || "RT05-RW02";
  const effectiveVuln =
    vulnerabilityType || cachedHousehold.vulnerabilityType || "LANSIA";

  const sopSteps = useMemo(() => {
    if (adaptiveSop && adaptiveSop.length > 0) return adaptiveSop.slice(0, 3);
    if (cachedHousehold.sopSteps && cachedHousehold.sopSteps.length > 0) {
      return cachedHousehold.sopSteps.slice(0, 3);
    }
    return getDisabilityProfileMeta(effectiveVuln).baseAdaptiveSop.slice(0, 3);
  }, [adaptiveSop, cachedHousehold.sopSteps, effectiveVuln]);

  if (!hydrated || emergency.status === "idle") {
    return null;
  }

  const checkinStatus = getCitizenCheckin(effectiveCode);
  const profileMeta = getDisabilityProfileMeta(effectiveVuln);
  const hasQueuedCheckin = queue.some((q) => q.type === "EMERGENCY_CHECKIN");

  const handleEmergencyCheckin = (
    status: "BUTUH_BANTUAN" | "AMAN"
  ) => {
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

  const emergencySourceLabel =
    emergency.status === "bmkg_auto"
      ? "Peringatan Dini BMKG"
      : "Peringatan Darurat RT";

  const smsStatusLabel =
    checkinStatus === "AMAN"
      ? "SUDAH AMAN"
      : "BUTUH BANTUAN EVAKUASI SEGERA";

  const smsBody = [
    `[DARURAT SIKAWAL - ${smsStatusLabel}]`,
    `Nama/Kode Rumah: ${effectiveName ? `${effectiveName} (${effectiveCode})` : effectiveCode}`,
    `Profil Kerentanan: ${profileMeta.label}`,
    `Status Darurat: ${emergencySourceLabel}`,
    `Alamat: ${effectiveAddress} (${effectiveRt})`,
    `Instruksi Bantuan: ${profileMeta.volunteerDispatchNote}`,
  ].join("\n");

  const smsHref = `sms:?body=${encodeURIComponent(smsBody)}`;

  const speechInstruction = [
    emergency.status === "bmkg_auto"
      ? "Peringatan darurat otomatis aktif."
      : "Peringatan darurat dari pengurus RT aktif.",
    emergency.message,
    "Tiga langkah aman keluarga Anda:",
    ...sopSteps.map((s, idx) => `Langkah ${idx + 1}: ${s}`),
  ].join(" ");

  return (
    <section
      role="alert"
      aria-live="assertive"
      aria-labelledby="mode-evakuasi-aktif-heading"
      data-voice-section={`Mode Evakuasi Darurat Aktif. ${emergency.message}`}
      className="rounded-[24px] border-4 border-[#FEF08A] bg-[#991B1B] text-white p-5 sm:p-6 space-y-5 shadow-lg"
    >
      {/* Header Status Darurat (Diam, Kontras Tinggi, Aman Epilepsi WCAG) */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="w-12 h-12 rounded-[14px] bg-[#FEF08A] text-[#111827] grid place-items-center shrink-0">
            <MaterialIcon name="warning" className="text-[30px]" />
          </span>
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF08A] text-[#111827] text-[13px] font-extrabold uppercase tracking-wide">
              <MaterialIcon name="campaign" className="text-[16px]" />
              <span>
                {emergency.status === "bmkg_auto"
                  ? "Mode Evakuasi Aktif • Peringatan BMKG"
                  : "Mode Evakuasi Aktif • Peringatan RT"}
              </span>
            </span>
            <h2
              id="mode-evakuasi-aktif-heading"
              className="text-[24px] sm:text-[28px] font-extrabold leading-tight text-white"
            >
              Segera Lakukan Evakuasi Aman
            </h2>
          </div>
        </div>

        <button
          type="button"
          data-voice-skip-auto="true"
          onClick={() => speakText(speechInstruction)}
          className="min-h-[56px] px-5 rounded-full bg-[#FEF08A] hover:bg-[#FDE047] text-[#111827] border-2 border-white font-extrabold text-[17px] inline-flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#FEF08A] focus-visible:outline-offset-[3px]"
        >
          <MaterialIcon name="volume_up" className="text-[24px]" />
          <span>Bacakan Instruksi Darurat</span>
        </button>
      </div>

      {/* Pesan Peringatan Aktif */}
      <div className="p-4 rounded-[16px] bg-[#7F1D1D] border-2 border-[#FEF08A]/80 text-[18px] font-bold leading-snug text-[#FEF08A]">
        {emergency.message}
      </div>

      {/* 3 Langkah Singkat SOP Adaptif Milik Warga (Offline Cache Ready) */}
      <div className="p-4 sm:p-5 rounded-[18px] bg-white text-[#111827] border-2 border-[#111827] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[19px] font-extrabold text-[#111827]">
            3 Langkah Aman Anda ({profileMeta.label})
          </h3>
          <span className="px-3 py-0.5 rounded-full bg-[#ECF7EE] border border-[#166534] text-[#166534] text-[13px] font-bold">
            Tersimpan Tanpa Sinyal
          </span>
        </div>

        <ol className="space-y-2.5 list-none p-0 m-0">
          {sopSteps.map((step, idx) => (
            <li
              key={idx}
              className="p-3 rounded-[12px] bg-[#FAF9F6] border border-[#C9C4D5] flex items-start gap-3"
            >
              <span className="w-8 h-8 rounded-full bg-[#991B1B] text-white font-extrabold text-[15px] grid place-items-center shrink-0 mt-0.5">
                {idx + 1}
              </span>
              <span className="text-[17px] font-semibold text-[#111827] leading-snug">
                {step}
              </span>
            </li>
          ))}
        </ol>
      </div>

      {/* Status Check-In Terkini & Antrean Offline */}
      {checkinStatus !== "BELUM_LAPOR" && (
        <div
          role="status"
          className={`p-4 rounded-[16px] border-2 font-extrabold text-[17px] space-y-2 ${
            checkinStatus === "BUTUH_BANTUAN"
              ? "bg-[#FEF08A] border-white text-[#111827]"
              : "bg-[#ECF7EE] border-[#166534] text-[#166534]"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <MaterialIcon
              name={checkinStatus === "BUTUH_BANTUAN" ? "sos" : "check_circle"}
              className="text-[24px] shrink-0"
            />
            <span>
              {checkinStatus === "BUTUH_BANTUAN"
                ? "Permintaan Bantuan tercatat! Tetap tenang menunggu relawan di titik paling aman."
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
          className="p-3.5 rounded-[14px] bg-[#ECF7EE] border-2 border-white text-[#166534] font-bold text-[15px] flex items-center gap-2"
        >
          <MaterialIcon name="cloud_done" className="text-[20px] shrink-0" />
          <span>{syncNotice}</span>
        </div>
      )}

      {/* 2 Tombol Aksi Ekstra Besar (min-h-[56px]) + Fallback SMS */}
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => handleEmergencyCheckin("BUTUH_BANTUAN")}
            className="min-h-[56px] px-6 rounded-full bg-[#FEF08A] hover:bg-[#FDE047] text-[#111827] border-2 border-white font-extrabold text-[18px] inline-flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#FEF08A] focus-visible:outline-offset-[3px]"
          >
            <MaterialIcon name="sos" className="text-[24px]" />
            <span>Saya Butuh Bantuan</span>
          </button>

          <button
            type="button"
            onClick={() => handleEmergencyCheckin("AMAN")}
            className="min-h-[56px] px-6 rounded-full bg-[#166534] hover:bg-[#14532d] text-white border-2 border-white font-extrabold text-[18px] inline-flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#FEF08A] focus-visible:outline-offset-[3px]"
          >
            <MaterialIcon name="check_circle" className="text-[24px]" />
            <span>Saya Sudah Aman</span>
          </button>
        </div>

        {/* Tombol Fallback SMS Selalu Tersedia Saat Darurat */}
        <a
          href={smsHref}
          className="w-full min-h-[56px] px-5 rounded-full bg-[#7F1D1D] hover:bg-[#450A0A] border-2 border-[#FEF08A] text-[#FEF08A] font-extrabold text-[16px] inline-flex items-center justify-center gap-2 focus-visible:outline-[3px] focus-visible:outline-[#FEF08A] focus-visible:outline-offset-[3px]"
        >
          <MaterialIcon name="sms" className="text-[22px]" />
          <span>Kirim SMS Darurat (Cadangan Tanpa Internet)</span>
        </a>
      </div>
    </section>
  );
}
