// components/warga/AccessibilityBar.tsx
"use client";

import React, { useEffect, useState } from "react";
import { MaterialIcon } from "@/components/dashboard/MaterialIcon";
import {
  applyAccessibilityToDocument,
  saveAccessibilityPrefs,
  SCALE_ORDER,
  type TextScaleLevel,
  useAccessibilityPrefs,
} from "@/lib/accessibility-prefs";
import { isSpeechSupported, speakText, stopSpeaking } from "@/lib/speech";

const SCALE_LABELS: Record<TextScaleLevel, string> = {
  normal: "Normal",
  large: "Besar",
  xlarge: "Ekstra Besar",
};

interface AccessibilityBarProps {
  /** Teks ringkasan halaman yang dibacakan ketika tombol "Bacakan" di bar ditekan */
  pageSummaryText?: string;
  /** Label wilayah/peran pada bar aksesibilitas */
  ariaLabel?: string;
  /** Teks cadangan jika pageSummaryText kosong */
  fallbackSpeechText?: string;
  /** Jika true, hanya menampilkan pengatur besar/kecil teks (A- / A+) tanpa kontras tinggi & TTS */
  textScaleOnly?: boolean;
}

export function AccessibilityBar({
  pageSummaryText,
  ariaLabel = "Alat Bantu Aksesibilitas Warga",
  fallbackSpeechText = "Selamat datang di Mode Warga SIKAWAL. Gunakan tombol periksa rumah, panduan tiga langkah, dan pengaturan keluarga sesuai kebutuhan Anda.",
  textScaleOnly = false,
}: AccessibilityBarProps) {
  const prefs = useAccessibilityPrefs();
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);

  useEffect(() => {
    applyAccessibilityToDocument(
      textScaleOnly ? { ...prefs, highContrast: false } : prefs
    );
  }, [prefs, textScaleOnly]);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const handleScaleStep = (delta: -1 | 1) => {
    const idx = SCALE_ORDER.indexOf(prefs.textScale);
    const nextIdx = Math.min(SCALE_ORDER.length - 1, Math.max(0, idx + delta));
    const nextScale = SCALE_ORDER[nextIdx];
    saveAccessibilityPrefs({ ...prefs, textScale: nextScale });
    if (!textScaleOnly && prefs.voiceGuide) {
      speakText(`Ukuran teks diubah ke ${SCALE_LABELS[nextScale]}`);
    }
  };

  const handleToggleContrast = () => {
    const nextContrast = !prefs.highContrast;
    saveAccessibilityPrefs({ ...prefs, highContrast: nextContrast });
    if (prefs.voiceGuide) {
      speakText(
        nextContrast
          ? "Mode kontras tinggi diaktifkan"
          : "Mode kontras tinggi dimatikan"
      );
    }
  };

  const handleToggleVoiceGuide = () => {
    const nextVoiceGuide = !prefs.voiceGuide;
    saveAccessibilityPrefs({ ...prefs, voiceGuide: nextVoiceGuide });
    if (nextVoiceGuide) {
      speakText(
        "Panduan suara aktif. Ketuk bagian, tombol, atau tab mana saja untuk mendengarkan penjelasannya."
      );
    } else {
      stopSpeaking();
      setIsSpeaking(false);
    }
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

    const ok = speakText(pageSummaryText?.trim() || fallbackSpeechText);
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
      aria-label={ariaLabel}
      data-voice-section={
        textScaleOnly
          ? undefined
          : `${ariaLabel}. Atur ukuran teks, kontras tinggi, panduan suara saat klik, atau bacakan ringkasan halaman.`
      }
      className="bg-[#F1EEFF] border-b border-[#E4E2F2] px-4 sm:px-6 lg:px-8 py-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 text-[14px] font-bold text-[#4330AB]">
          <MaterialIcon
            name={textScaleOnly ? "format_size" : "accessibility_new"}
            className="text-[20px]"
          />
          <span>{textScaleOnly ? "Ukuran Teks:" : "Aksesibilitas:"}</span>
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
              data-voice-skip-auto="true"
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
              data-voice-skip-auto="true"
              onClick={() => handleScaleStep(1)}
              disabled={currentIdx === SCALE_ORDER.length - 1}
              aria-label="Perbesar ukuran teks"
              className="min-h-[40px] min-w-[44px] px-2.5 rounded-full font-extrabold text-[16px] text-[#4330AB] hover:bg-[#F1EEFF] disabled:opacity-40 cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD]"
            >
              A+
            </button>
          </div>

          {!textScaleOnly && (
            <>
              {/* Toggle Kontras Tinggi */}
              <button
                type="button"
                data-voice-skip-auto="true"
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
                  {prefs.highContrast
                    ? "Kontras Tinggi: Aktif"
                    : "Kontras Tinggi"}
                </span>
              </button>

              {/* Toggle Panduan Suara Otomatis (Jelaskan bagian, tombol & tab saat diklik) */}
              <button
                type="button"
                data-voice-skip-auto="true"
                aria-pressed={prefs.voiceGuide}
                onClick={handleToggleVoiceGuide}
                className={`min-h-[44px] px-4 rounded-full border-2 font-bold text-[14px] inline-flex items-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] ${
                  prefs.voiceGuide
                    ? "bg-[#4330AB] border-[#4330AB] text-white"
                    : "bg-white border-[#4330AB] text-[#4330AB] hover:bg-white/80"
                }`}
              >
                <MaterialIcon
                  name={
                    prefs.voiceGuide ? "record_voice_over" : "voice_over_off"
                  }
                  className="text-[19px]"
                />
                <span>
                  {prefs.voiceGuide ? "Suara Klik: Aktif" : "Suara Klik: Mati"}
                </span>
              </button>

              {/* Helper Text-to-Speech: Bacakan Halaman */}
              <button
                type="button"
                data-voice-skip-auto="true"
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
                <span>{isSpeaking ? "Hentikan Suara" : "Bacakan Halaman"}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {!textScaleOnly && speechNotice && (
        <p role="status" className="mt-1.5 text-[14px] font-bold text-[#92400E]">
          {speechNotice}
        </p>
      )}
    </div>
  );
}
