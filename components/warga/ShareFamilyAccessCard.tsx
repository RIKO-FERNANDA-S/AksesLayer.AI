// components/warga/ShareFamilyAccessCard.tsx
"use client";

import React, { useMemo, useState, useSyncExternalStore } from "react";
import { MaterialIcon } from "@/components/dashboard/MaterialIcon";
import { FAMILY_PIN_HINTS_KEY, getFamilyPinHint } from "@/lib/local-session";
import { speakText } from "@/lib/speech";

interface ShareFamilyAccessCardProps {
  familyCode: string;
  familyName?: string | null;
  streetAddress?: string | null;
  rtCode?: string | null;
  hasPin?: boolean;
  compact?: boolean;
}

const subscribeNoop = () => () => {};
const getClientOrigin = () =>
  typeof window !== "undefined" ? window.location.origin : "https://sikawal.id";
const getServerOrigin = () => "https://sikawal.id";

function subscribePinHints(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  const handler = (e: StorageEvent) => {
    if (e.key === null || e.key === FAMILY_PIN_HINTS_KEY) {
      onStoreChange();
    }
  };
  window.addEventListener("storage", handler);
  return () => window.removeEventListener("storage", handler);
}

export function buildFamilyMagicUrl(
  origin: string,
  familyCode: string,
  pin?: string
): string {
  const cleanCode = familyCode.trim().toUpperCase();
  const cleanPin = (pin || "").trim();
  if (cleanPin) {
    return `${origin}/login?kode=${encodeURIComponent(
      cleanCode
    )}&pin=${encodeURIComponent(cleanPin)}`;
  }
  return `${origin}/login?kode=${encodeURIComponent(cleanCode)}`;
}

export function buildFamilyWhatsAppMessage(params: {
  magicUrl: string;
  familyCode: string;
  pin?: string;
  familyName?: string | null;
  streetAddress?: string | null;
  rtCode?: string | null;
  hasPin?: boolean;
}): string {
  const displayName =
    params.familyName?.trim() || `Keluarga ${params.familyCode.toUpperCase()}`;
  const cleanPin = (params.pin || "").trim();
  const locationLine =
    params.streetAddress || params.rtCode
      ? `Alamat: ${params.streetAddress || "-"} (${params.rtCode || "RT setempat"})`
      : null;

  const lines = [
    `*Akses Panduan Evakuasi & SOP Rumah — ${displayName}*`,
    "Gunakan tautan di bawah ini untuk langsung membuka aplikasi SIKAWAL tanpa mengetik kode manual:",
    params.magicUrl,
  ];

  if (locationLine) {
    lines.push("", locationLine);
  }

  lines.push(
    "",
    "Info cadangan jika tautan tidak bisa diklik:",
    `• Kode Keluarga: ${params.familyCode.toUpperCase()}`,
    cleanPin
      ? `• PIN Keluarga: ${cleanPin}`
      : params.hasPin
        ? "• PIN Keluarga: (masukkan PIN keluarga Anda)"
        : "• PIN Keluarga: Tidak memakai PIN (langsung masuk)"
  );

  return lines.join("\n");
}

export function ShareFamilyAccessCard({
  familyCode,
  familyName,
  streetAddress,
  rtCode,
  hasPin = false,
  compact = false,
}: ShareFamilyAccessCardProps) {
  const origin = useSyncExternalStore(
    subscribeNoop,
    getClientOrigin,
    getServerOrigin
  );
  const storedPinHint = useSyncExternalStore(
    subscribePinHints,
    () => getFamilyPinHint(familyCode),
    () => ""
  );

  const [manualPin, setManualPin] = useState<string | null>(null);
  const [showPin, setShowPin] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const effectivePin = manualPin !== null ? manualPin : storedPinHint;

  const magicUrl = useMemo(
    () => buildFamilyMagicUrl(origin, familyCode, effectivePin),
    [origin, familyCode, effectivePin]
  );

  const waMessage = useMemo(
    () =>
      buildFamilyWhatsAppMessage({
        magicUrl,
        familyCode,
        pin: effectivePin,
        familyName,
        streetAddress,
        rtCode,
        hasPin,
      }),
    [magicUrl, familyCode, effectivePin, familyName, streetAddress, rtCode, hasPin]
  );

  const handleShareWhatsApp = () => {
    if (typeof window === "undefined") return;
    const liveOrigin = window.location.origin || origin;
    const liveUrl = buildFamilyMagicUrl(liveOrigin, familyCode, effectivePin);
    const liveMessage = buildFamilyWhatsAppMessage({
      magicUrl: liveUrl,
      familyCode,
      pin: effectivePin,
      familyName,
      streetAddress,
      rtCode,
      hasPin,
    });
    window.open(
      `https://wa.me/?text=${encodeURIComponent(liveMessage)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const handleCopyLink = async () => {
    const liveOrigin =
      typeof window !== "undefined" ? window.location.origin : origin;
    const liveUrl = buildFamilyMagicUrl(liveOrigin, familyCode, effectivePin);

    let copied = false;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(liveUrl);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied && typeof document !== "undefined") {
      try {
        const textarea = document.createElement("textarea");
        textarea.value = liveUrl;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      } catch {
        // Abaikan jika browser memblokir penyalinan
      }
    }

    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const needsManualPinHint = hasPin && !storedPinHint;

  return (
    <section
      aria-label="Bagikan Akses Keluarga"
      className={`rounded-[18px] border border-[#C9C4D5] bg-[#F1EEFF]/70 space-y-3 ${
        compact ? "p-4" : "p-5"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="text-[18px] font-bold text-[#1C1A27] flex items-center gap-2">
            <MaterialIcon name="group_add" className="text-[22px] text-[#4330AB]" />
            <span>Akses Keluarga &amp; Pengasuh</span>
          </h3>
          <p className="text-[14px] text-[#474553] leading-snug">
            Kirim tautan langsung agar anak, saudara, atau pengasuh bisa membuka
            Panduan Evakuasi &amp; SOP rumah tanpa mengetik kode manual.
          </p>
        </div>

        <button
          type="button"
          data-voice-skip-auto="true"
          onClick={() =>
            speakText(
              `Bagikan akses keluarga untuk Kode Rumah ${familyCode}. Ketuk tombol Bagikan Akses ke Keluarga melalui WhatsApp atau Salin Link.`
            )
          }
          aria-label="Bacakan info bagikan akses keluarga"
          className="min-h-[40px] px-3 rounded-full border border-[#166534] bg-[#ECF7EE] text-[#166534] font-bold text-[13px] inline-flex items-center gap-1 cursor-pointer shrink-0"
        >
          <MaterialIcon name="volume_up" className="text-[17px]" />
          <span>Bacakan</span>
        </button>
      </div>

      {/* Input PIN opsional bila perangkat belum menyimpan PIN saat ini */}
      {(hasPin || effectivePin) && (
        <div className="p-3 rounded-[14px] bg-white border border-[#E4E2F2] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor={`magic-pin-${familyCode}`}
              className="text-[14px] font-bold text-[#1C1A27]"
            >
              PIN ikut disertakan di tautan
              {needsManualPinHint && !manualPin ? " (isi jika ingin otomatis masuk)" : ""}
            </label>
            <span className="text-[12px] font-semibold text-[#474553]">
              Kode: <strong className="font-mono text-[#4330AB]">{familyCode}</strong>
            </span>
          </div>
          <div className="flex gap-2">
            <input
              id={`magic-pin-${familyCode}`}
              type={showPin ? "text" : "password"}
              maxLength={16}
              value={effectivePin}
              onChange={(e) => setManualPin(e.target.value.replace(/\s/g, ""))}
              placeholder="Masukkan PIN keluarga (opsional)"
              className="flex-1 min-w-0 h-11 px-3 rounded-[10px] border border-[#C9C4D5] bg-[#FBFBFB] font-mono text-[15px] font-bold text-[#1C1A27] placeholder:font-sans placeholder:font-normal placeholder:text-[13px]"
            />
            <button
              type="button"
              onClick={() => setShowPin((prev) => !prev)}
              className="h-11 px-3 rounded-[10px] border border-[#4330AB] bg-white text-[#4330AB] font-bold text-[13px] cursor-pointer shrink-0"
            >
              {showPin ? "Tutup" : "Lihat"}
            </button>
          </div>
        </div>
      )}

      {/* Preview tautan cadangan ringkas */}
      <div className="px-3 py-2 rounded-[12px] bg-white border border-[#E4E2F2] text-[13px] text-[#474553] truncate font-mono">
        {magicUrl}
      </div>

      {/* Tombol Aksi Utama WhatsApp & Tombol Sekunder Salin Link */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <button
          type="button"
          onClick={handleShareWhatsApp}
          title={waMessage}
          className="flex-1 min-h-[48px] px-4 py-2.5 rounded-full bg-[#166534] hover:bg-[#14532D] text-white font-bold text-[15px] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
        >
          <MaterialIcon name="share" className="text-[20px] shrink-0" />
          <span>Bagikan Akses ke Keluarga (WhatsApp)</span>
        </button>

        <button
          type="button"
          onClick={handleCopyLink}
          className="min-h-[48px] px-5 py-2.5 rounded-full border-2 border-[#4330AB] bg-white hover:bg-[#F1EEFF] text-[#4330AB] font-bold text-[15px] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
        >
          <MaterialIcon
            name={copiedLink ? "check_circle" : "link"}
            className="text-[20px] shrink-0"
          />
          <span>{copiedLink ? "Tersalin!" : "Salin Link"}</span>
        </button>
      </div>
    </section>
  );
}
