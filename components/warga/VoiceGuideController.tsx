// components/warga/VoiceGuideController.tsx
"use client";

import React, { Suspense, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useAccessibilityPrefs } from "@/lib/accessibility-prefs";
import {
  extractCleanVoiceText,
  isSpeechSupported,
  speakText,
  stopSpeaking,
} from "@/lib/speech";

const ROUTE_VOICE_MAP: Record<string, string> = {
  "/warga":
    "Halaman Ringkasan Rumah. Menampilkan skor risiko rumah, progres tiga langkah perbaikan, riwayat pemeriksaan, dan identitas rumah siaga Anda.",
  "/warga/periksa":
    "Halaman Periksa Rumah Anda. Ambil atau pilih foto kamar tidur dan area teras untuk memeriksa rintangan jalur evakuasi.",
  "/warga/panduan":
    "Halaman Panduan Aman Tiga Langkah dan SOP Adaptif. Tandai langkah perbaikan yang sudah selesai dirapikan.",
  "/warga/catatan":
    "Halaman Catatan Pribadi Keluarga. Simpan pengingat penting seperti lokasi obat, kunci, atau alat bantu khusus keluarga Anda.",
  "/warga/riwayat":
    "Halaman Riwayat dan Keamanan Perangkat. Lihat riwayat pemeriksaan rumah, bagikan kode rumah, atau keluarkan perangkat lain.",
  "/warga/pengaturan":
    "Halaman Pengaturan Akun dan Keluarga. Ubah nama keluarga, kata sandi atau PIN, kondisi difabel atau lansia, jumlah orang di rumah, dan alamat.",
  "/login":
    "Halaman Masuk SIKAWAL. Pilih tab Warga atau Petugas untuk masuk ke akun Anda.",
  "/register":
    "Halaman Daftar Gratis SIKAWAL. Daftarkan rumah keluarga atau akun petugas tanpa memerlukan NIK.",
  "/dashboard/rt":
    "Halaman Dasbor Pengurus RT. Pantau rumah prioritas, kontrol siaga darurat, dan kebutuhan logistik warga.",
  "/dashboard/rt/peta":
    "Halaman Peta Marking Jalan Wilayah RT. Ketuk atau geser pin rumah warga untuk menyesuaikan titik lokasi.",
  "/dashboard/rt/prioritas":
    "Halaman Daftar Prioritas Evakuasi Wilayah RT.",
  "/dashboard/rt/laporan":
    "Halaman Laporan Resmi Kelurahan.",
};

function resolveInputFieldLabel(field: Element): string {
  const id = field.getAttribute("id");
  if (id) {
    try {
      const escaped = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(id) : id;
      const lbl = document.querySelector(`label[for="${escaped}"]`);
      const lblText = extractCleanVoiceText(lbl);
      if (lblText) return lblText;
    } catch {
      // Ignore selector error
    }
  }
  const wrappingLabel = field.closest("label");
  if (wrappingLabel) {
    const lblText = extractCleanVoiceText(wrappingLabel);
    if (lblText) return lblText;
  }
  return (
    field.getAttribute("aria-label") ||
    field.getAttribute("placeholder") ||
    "isian"
  );
}

function resolveSectionSummary(sectionEl: Element): string {
  const explicit = sectionEl.getAttribute("data-voice-section");
  if (explicit && explicit.trim()) return explicit.trim();

  const heading = sectionEl.querySelector("h1, h2, h3, h4, legend");
  const headingText = extractCleanVoiceText(heading);
  const subP = sectionEl.querySelector("p");
  const subText = extractCleanVoiceText(subP);

  if (headingText && subText && subText !== headingText) {
    return `${headingText}. ${subText.slice(0, 160)}`;
  }
  if (headingText) return headingText;
  return extractCleanVoiceText(sectionEl).slice(0, 160);
}

function VoiceRouteAnnouncer({
  voiceGuide,
  hasInteractedRef,
}: {
  voiceGuide: boolean;
  hasInteractedRef: React.MutableRefObject<boolean>;
}) {
  const pathname = usePathname();
  const prevPathRef = useRef<string | null>(null);

  useEffect(() => {
    if (pathname?.startsWith("/dashboard/bpbd")) {
      stopSpeaking();
      if (typeof document !== "undefined") {
        document.documentElement.classList.remove("high-contrast");
      }
    }

    if (prevPathRef.current === null) {
      prevPathRef.current = pathname;
      return;
    }
    if (prevPathRef.current === pathname) return;
    prevPathRef.current = pathname;

    if (pathname?.startsWith("/dashboard/bpbd")) {
      return;
    }

    if (!voiceGuide || !hasInteractedRef.current || !isSpeechSupported()) {
      return;
    }

    const timer = window.setTimeout(() => {
      const mapped = ROUTE_VOICE_MAP[pathname];
      if (mapped) {
        speakText(`Berpindah ke ${mapped}`);
        return;
      }
      const h1 = document.querySelector("h1");
      const h1Text = extractCleanVoiceText(h1);
      if (h1Text) {
        speakText(`Berpindah ke halaman ${h1Text}`);
      }
    }, 220);

    return () => window.clearTimeout(timer);
  }, [pathname, voiceGuide, hasInteractedRef]);

  return null;
}

export function VoiceGuideController() {
  const { voiceGuide } = useAccessibilityPrefs();
  const hasInteractedRef = useRef(false);
  const lastSpokenAtRef = useRef(0);

  // Jelaskan bagian, tombol, kolom isian, atau tab saat diklik
  useEffect(() => {
    if (typeof document === "undefined") return;

    const handleClick = (e: MouseEvent) => {
      hasInteractedRef.current = true;
      if (window.location.pathname.startsWith("/dashboard/bpbd")) return;
      if (!voiceGuide || !isSpeechSupported()) return;

      const rawTarget = e.target as Element | null;
      if (!rawTarget || typeof rawTarget.closest !== "function") return;

      // Jangan timpa tombol yang memang bertugas membacakan teks khusus ("Bacakan...")
      if (rawTarget.closest("[data-voice-skip-auto='true']")) return;

      const now = Date.now();
      if (now - lastSpokenAtRef.current < 140) {
        return;
      }

      // 1. Tab switcher ([role="tab"])
      const tabEl = rawTarget.closest('[role="tab"]');
      if (tabEl) {
        const tabLabel = extractCleanVoiceText(tabEl);
        const tabDesc = tabEl.getAttribute("data-voice-tab-desc") || "";
        if (tabLabel) {
          lastSpokenAtRef.current = now;
          speakText(
            `Berpindah ke tab ${tabLabel}.${tabDesc ? ` ${tabDesc}` : ""}`
          );
        }
        return;
      }

      // 2. Tombol atau tautan menu
      const actionEl = rawTarget.closest("button, a[href]");
      if (actionEl) {
        const customVoice = actionEl.getAttribute("data-voice-label");
        const cleanLabel = customVoice || extractCleanVoiceText(actionEl);
        if (!cleanLabel) return;

        lastSpokenAtRef.current = now;
        const isNavLink =
          actionEl.tagName.toLowerCase() === "a" &&
          Boolean(actionEl.closest("nav, aside"));
        if (isNavLink) {
          speakText(`Membuka menu ${cleanLabel}`);
        } else if (customVoice) {
          speakText(customVoice);
        } else {
          speakText(`Tombol ${cleanLabel}`);
        }
        return;
      }

      // 3. Label pilihan (radio / checkbox card)
      const labelEl = rawTarget.closest("label");
      if (labelEl) {
        const innerChoice = labelEl.querySelector(
          'input[type="radio"], input[type="checkbox"]'
        );
        const labelText = extractCleanVoiceText(labelEl);
        if (labelText) {
          lastSpokenAtRef.current = now;
          speakText(
            innerChoice
              ? `Memilih opsi ${labelText}`
              : `Kolom ${labelText}`
          );
          return;
        }
      }

      // 4. Input / Select / Textarea
      const fieldEl = rawTarget.closest("input, select, textarea");
      if (fieldEl) {
        const fieldLabel = resolveInputFieldLabel(fieldEl);
        if (fieldLabel) {
          lastSpokenAtRef.current = now;
          speakText(`Kolom isian ${fieldLabel}`);
        }
        return;
      }

      // 5. Bagian / Kartu / Region yang diklik langsung
      const sectionEl = rawTarget.closest(
        '[data-voice-section], section, article, [role="region"]'
      );
      if (sectionEl) {
        const summary = resolveSectionSummary(sectionEl);
        if (summary) {
          lastSpokenAtRef.current = now;
          speakText(`Ini bagian ${summary}`);
        }
      }
    };

    document.addEventListener("click", handleClick, false);
    return () => {
      document.removeEventListener("click", handleClick, false);
    };
  }, [voiceGuide]);

  return (
    <Suspense fallback={null}>
      <VoiceRouteAnnouncer
        voiceGuide={voiceGuide}
        hasInteractedRef={hasInteractedRef}
      />
    </Suspense>
  );
}
