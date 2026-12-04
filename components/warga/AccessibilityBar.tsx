// components/warga/AccessibilityBar.tsx
"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { MaterialIcon } from "@/components/dashboard/MaterialIcon";
import { isSpeechSupported, speakText, stopSpeaking } from "@/lib/speech";

const ACCESSIBILITY_STORAGE_KEY = "sikawal_accessibility_prefs_v1";
const ACCESSIBILITY_SYNC_EVENT = "sikawal-accessibility-sync";

export type TextScaleLevel = "normal" | "large" | "xlarge";

interface AccessibilityPrefs {
  textScale: TextScaleLevel;
  highContrast: boolean;
}

const DEFAULT_PREFS: AccessibilityPrefs = {
  textScale: "normal",
  highContrast: false,
};

const SCALE_ORDER: TextScaleLevel[] = ["normal", "large", "xlarge"];

const SCALE_LABELS: Record<TextScaleLevel, string> = {
  normal: "Normal",
  large: "Besar",
  xlarge: "Ekstra Besar",
};

const SCALE_FONT_PX: Record<TextScaleLevel, string> = {
  normal: "18px",
  large: "20px",
  xlarge: "22px",
};

let cachedRawPrefs: string | null = null;
let cachedParsedPrefs: AccessibilityPrefs = DEFAULT_PREFS;

function getPrefsSnapshot(): AccessibilityPrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(ACCESSIBILITY_STORAGE_KEY);
    if (!raw) {
      cachedRawPrefs = null;
      cachedParsedPrefs = DEFAULT_PREFS;
      return DEFAULT_PREFS;
    }
    if (raw === cachedRawPrefs) return cachedParsedPrefs;
    const parsed = JSON.parse(raw) as Partial<AccessibilityPrefs>;
    const textScale: TextScaleLevel = SCALE_ORDER.includes(
      parsed.textScale as TextScaleLevel
    )
      ? (parsed.textScale as TextScaleLevel)
      : "normal";
    cachedRawPrefs = raw;
    cachedParsedPrefs = {
      textScale,
      highContrast: Boolean(parsed.highContrast),
    };
    return cachedParsedPrefs;
  } catch {
    return DEFAULT_PREFS;
  }
}

function getServerPrefsSnapshot(): AccessibilityPrefs {
  return DEFAULT_PREFS;
}

function subscribePrefs(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === ACCESSIBILITY_STORAGE_KEY) callback();
  };
  const onLocalSync = () => callback();
  window.addEventListener("storage", onStorage);
  window.addEventListener(ACCESSIBILITY_SYNC_EVENT, onLocalSync);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(ACCESSIBILITY_SYNC_EVENT, onLocalSync);
  };
}

function applyAccessibilityToDocument(prefs: AccessibilityPrefs) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-text-scale", prefs.textScale);
  root.style.fontSize = SCALE_FONT_PX[prefs.textScale];
  if (prefs.highContrast) {
    root.classList.add("high-contrast");
  } else {
    root.classList.remove("high-contrast");
  }
}

interface AccessibilityBarProps {
  /** Teks ringkasan halaman yang dibacakan ketika tombol "Bacakan" di bar ditekan */
  pageSummaryText?: string;
}

export function AccessibilityBar({ pageSummaryText }: AccessibilityBarProps) {
  const prefs = useSyncExternalStore(
    subscribePrefs,
    getPrefsSnapshot,
    getServerPrefsSnapshot
  );
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);

  useEffect(() => {
    applyAccessibilityToDocument(prefs);
  }, [prefs]);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const persistPrefs = (next: AccessibilityPrefs) => {
    applyAccessibilityToDocument(next);
    if (typeof window === "undefined") return;
    try {
      const raw = JSON.stringify(next);
      cachedRawPrefs = raw;
      cachedParsedPrefs = next;
      window.localStorage.setItem(ACCESSIBILITY_STORAGE_KEY, raw);
      window.dispatchEvent(new CustomEvent(ACCESSIBILITY_SYNC_EVENT));
    } catch {
      // Ignore storage error
    }
  };

  const handleScaleStep = (delta: -1 | 1) => {
    const idx = SCALE_ORDER.indexOf(prefs.textScale);
    const nextIdx = Math.min(SCALE_ORDER.length - 1, Math.max(0, idx + delta));
    const nextScale = SCALE_ORDER[nextIdx];
    persistPrefs({ textScale: nextScale, highContrast: prefs.highContrast });
  };

  const handleToggleContrast = () => {
    persistPrefs({
      textScale: prefs.textScale,
      highContrast: !prefs.highContrast,
    });
  };

  const handleToggleSpeak = () => {
    setSpeechNotice(null);
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }

    if (!isSpeechSupported()) {
      setSpeechNotice("Fitur suara belum didukung di browser perangkat ini.");
      return;
    }

    const fallbackText =
      "Selamat datang di Mode Warga SIKAWAL. Gunakan tombol periksa rumah, panduan tiga langkah, dan pengaturan keluarga sesuai kebutuhan Anda.";
    const ok = speakText(pageSummaryText?.trim() || fallbackText);
    if (ok) {
      setIsSpeaking(true);
      try {
        const checkInterval = window.setInterval(() => {
          if (!window.speechSynthesis.speaking) {
            setIsSpeaking(false);
            window.clearInterval(checkInterval);
          }
        }, 400);
      } catch {
        // Ignore polling cleanup
      }
    } else {
      setSpeechNotice("Tidak dapat memulai pembacaan suara.");
    }
  };

  const currentIdx = SCALE_ORDER.indexOf(prefs.textScale);

  return (
    <div
      role="region"
      aria-label="Alat Bantu Aksesibilitas Warga"
      className="bg-[#F1EEFF] border-b border-[#E4E2F2] px-4 sm:px-6 lg:px-8 py-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 text-[14px] font-bold text-[#4330AB]">
          <MaterialIcon name="accessibility_new" className="text-[20px]" />
          <span>Aksesibilitas:</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Skala Teks A- / A+ */}
          <div
            role="group"
            aria-label="Ukuran Teks"
            className="inline-flex items-center gap-1 bg-white rounded-full border border-[#C9C4D5] p-1"
          >
            <button
              type="button"
              onClick={() => handleScaleStep(-1)}
              disabled={currentIdx === 0}
              aria-label="Perkecil ukuran teks"
              className="min-h-[40px] min-w-[44px] px-2.5 rounded-full font-extrabold text-[15px] text-[#4330AB] hover:bg-[#F1EEFF] disabled:opacity-40 cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD]"
            >
              A-
            </button>
            <span className="px-2 text-[14px] font-bold text-[#1C1A27] select-none">
              {SCALE_LABELS[prefs.textScale]}
            </span>
            <button
              type="button"
              onClick={() => handleScaleStep(1)}
              disabled={currentIdx === SCALE_ORDER.length - 1}
              aria-label="Perbesar ukuran teks"
              className="min-h-[40px] min-w-[44px] px-2.5 rounded-full font-extrabold text-[16px] text-[#4330AB] hover:bg-[#F1EEFF] disabled:opacity-40 cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD]"
            >
              A+
            </button>
          </div>

          {/* Toggle Kontras Tinggi */}
          <button
            type="button"
            aria-pressed={prefs.highContrast}
            onClick={handleToggleContrast}
            className={`min-h-[44px] px-4 rounded-full border-2 font-bold text-[14px] inline-flex items-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] ${
              prefs.highContrast
                ? "bg-[#111827] border-[#111827] text-[#FEF08A]"
                : "bg-white border-[#4330AB] text-[#4330AB] hover:bg-white/80"
            }`}
          >
            <MaterialIcon name="contrast" className="text-[19px]" />
            <span>
              {prefs.highContrast ? "Kontras Tinggi: Aktif" : "Kontras Tinggi"}
            </span>
          </button>

          {/* Helper Text-to-Speech */}
          <button
            type="button"
            aria-pressed={isSpeaking}
            onClick={handleToggleSpeak}
            className={`min-h-[44px] px-4 rounded-full border-2 font-bold text-[14px] inline-flex items-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] ${
              isSpeaking
                ? "bg-[#166534] border-[#166534] text-white"
                : "bg-white border-[#166534] text-[#166534] hover:bg-[#ECF7EE]"
            }`}
          >
            <MaterialIcon
              name={isSpeaking ? "stop_circle" : "volume_up"}
              className="text-[19px]"
            />
            <span>{isSpeaking ? "Hentikan Suara" : "Bacakan"}</span>
          </button>
        </div>
      </div>

      {speechNotice && (
        <p role="status" className="mt-1.5 text-[14px] font-bold text-[#92400E]">
          {speechNotice}
        </p>
      )}
    </div>
  );
}
