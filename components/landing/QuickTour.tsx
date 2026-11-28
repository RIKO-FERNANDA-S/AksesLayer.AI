// components/landing/QuickTour.tsx
"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";

const EASE_AWWWARDS = [0.16, 1, 0.3, 1] as const;

interface QuickTourProps {
  isOpen: boolean;
  onClose: () => void;
}

interface TourSlide {
  id: number;
  title: string;
  zone: string;
  metric: string;
  description: string;
  image: string;
}

const TOUR_SLIDES: TourSlide[] = [
  {
    id: 1,
    title: "Zona 1: Audit Kamar Tidur Lansia",
    zone: "AI Spatial Sensor · Closed-Vocabulary BNPB",
    metric: "Deteksi Rintangan < 3 Detik",
    description:
      "AI mendeteksi lemari tinggi tanpa pengait, kasur di bawah kaca jendela, dan celah sempit yang menghambat pemindahan ke kursi roda saat gempa.",
    image:
      "https://images.unsplash.com/photo-1547683905-f686c993aae5?auto=format&fit=crop&w=1400&q=80",
  },
  {
    id: 2,
    title: "Zona 2: Jalur Evakuasi Teras & Gang",
    zone: "Human-in-the-Loop & Pedoman PUPR (90 cm)",
    metric: "Skor Risiko Turun Seketika Saat Dirapikan",
    description:
      "Warga memverifikasi hasil deteksi dan menandai rintangan yang sudah dibersihkan. Kode deterministik langsung menurunkan skor risiko secara transparan.",
    image:
      "https://images.unsplash.com/photo-1576765608535-5f04d1e3f289?auto=format&fit=crop&w=1400&q=80",
  },
  {
    id: 3,
    title: "Dasbor Prioritas RT & Tanggap BPBD",
    zone: "Rumus Triase S_priority = 0.45V + 0.35H + 0.20C",
    metric: "100% Privasi Terjaga Tanpa Rekam Medis",
    description:
      "Pengurus RT menerima rekomendasi jumlah relawan dan alat bantu evakuasi (kursi roda/tandu) secara presisi tanpa membocorkan diagnosis medis warga.",
    image:
      "https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=1400&q=80",
  },
];

const SLIDE_DURATION_MS = 6600; // ~20 detik total untuk 3 slide

export function QuickTour({ isOpen, onClose }: QuickTourProps) {
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const startTimeRef = useRef<number>(0);
  const elapsedBeforePauseRef = useRef<number>(0);
  const animationFrameRef = useRef<number | null>(null);

  // Tutup dengan ESC & kunci scroll body
  useEffect(() => {
    if (!isOpen) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") {
        elapsedBeforePauseRef.current = 0;
        setProgress(0);
        setCurrentSlideIndex((prev) => (prev + 1) % TOUR_SLIDES.length);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  // Pause otomatis saat tab tidak aktif
  useEffect(() => {
    if (!isOpen) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        setIsPaused(true);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [isOpen]);

  // Loop progress bar linear
  useEffect(() => {
    if (!isOpen) {
      setCurrentSlideIndex(0);
      setProgress(0);
      elapsedBeforePauseRef.current = 0;
      return;
    }

    if (isPaused) {
      if (animationFrameRef.current)
        cancelAnimationFrame(animationFrameRef.current);
      return;
    }

    startTimeRef.current = Date.now() - elapsedBeforePauseRef.current;

    const tick = () => {
      const elapsed = Date.now() - startTimeRef.current;
      elapsedBeforePauseRef.current = elapsed;
      const currentPct = Math.min((elapsed / SLIDE_DURATION_MS) * 100, 100);
      setProgress(currentPct);

      if (elapsed >= SLIDE_DURATION_MS) {
        elapsedBeforePauseRef.current = 0;
        setProgress(0);
        setCurrentSlideIndex((prev) => {
          if (prev >= TOUR_SLIDES.length - 1) {
            onClose();
            return 0;
          }
          return prev + 1;
        });
      } else {
        animationFrameRef.current = requestAnimationFrame(tick);
      }
    };

    animationFrameRef.current = requestAnimationFrame(tick);

    return () => {
      if (animationFrameRef.current)
        cancelAnimationFrame(animationFrameRef.current);
    };
  }, [isOpen, isPaused, currentSlideIndex, onClose]);

  const handleNext = () => {
    elapsedBeforePauseRef.current = 0;
    setProgress(0);
    setCurrentSlideIndex((prev) => (prev + 1) % TOUR_SLIDES.length);
  };

  const currentSlide = TOUR_SLIDES[currentSlideIndex];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Tur Cepat KAWAL.AI 20 Detik"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4 }}
          className="fixed inset-0 z-50 bg-[#0b0f10] text-white flex flex-col justify-between overflow-hidden"
        >
          {/* Progress Bar Atas (3 Segmen Slide) */}
          <div className="absolute top-0 left-0 right-0 z-20 px-6 sm:px-12 pt-6 pb-4 bg-gradient-to-b from-black/85 to-transparent flex flex-col gap-4">
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {TOUR_SLIDES.map((slide, idx) => (
                <div
                  key={slide.id}
                  className="h-1.5 bg-white/20 rounded-full overflow-hidden"
                >
                  <div
                    className="h-full bg-[#3fb877] transition-all duration-75"
                    style={{
                      width:
                        idx < currentSlideIndex
                          ? "100%"
                          : idx === currentSlideIndex
                          ? `${progress}%`
                          : "0%",
                    }}
                  />
                </div>
              ))}
            </div>

            {/* Kontrol Header Tur */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="bg-[#1a8750]/30 text-[#3fb877] border border-[#3fb877]/30 text-[10px] sm:text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                  Tur Cepat · 20 Detik
                </span>
                <span className="text-xs text-white/70 font-mono">
                  Langkah {currentSlideIndex + 1} dari {TOUR_SLIDES.length}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPaused((p) => !p)}
                  className="bg-white/10 hover:bg-white/20 text-white text-xs font-semibold px-3.5 py-1.5 rounded-full transition cursor-pointer"
                >
                  {isPaused ? "▶ Lanjutkan" : "⏸ Jeda"}
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="bg-white text-[#0b0f10] hover:bg-white/90 text-xs font-bold px-4 py-1.5 rounded-full transition cursor-pointer active:scale-95"
                >
                  Tutup Tur ✕
                </button>
              </div>
            </div>
          </div>

          {/* Gambar Latar Fullbleed dengan Crossfade + Scale (1.05 -> 1) */}
          <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentSlide.id}
                initial={{ opacity: 0, scale: 1.05 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.7, ease: EASE_AWWWARDS }}
                className="absolute inset-0"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={currentSlide.image}
                  alt={currentSlide.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent" />
              </motion.div>
            </AnimatePresence>

            {/* Konten Teks Slide */}
            <div className="relative z-10 max-w-4xl px-6 sm:px-12 text-left self-end pb-20 sm:pb-24 w-full">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentSlide.id}
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.5, delay: 0.12, ease: EASE_AWWWARDS }}
                  className="flex flex-col gap-2.5 sm:gap-3"
                >
                  <span className="text-xs sm:text-sm font-mono text-[#3fb877] font-bold uppercase tracking-widest">
                    {currentSlide.zone}
                  </span>
                  <h3 className="text-2xl sm:text-5xl font-black uppercase tracking-tight text-white">
                    {currentSlide.title}
                  </h3>
                  <div className="inline-flex items-center gap-2 bg-[#1a8750]/30 border border-[#3fb877]/40 text-[#3fb877] font-black text-xs sm:text-lg px-4 py-2 rounded-xl w-fit">
                    <span>⚡</span>
                    <span>{currentSlide.metric}</span>
                  </div>
                  <p className="text-xs sm:text-base text-white/80 max-w-2xl leading-relaxed mt-1">
                    {currentSlide.description}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          {/* Kontrol Bawah: Coba Langsung & Slide Berikutnya */}
          <div className="absolute bottom-6 right-6 sm:right-12 z-20 flex items-center gap-3">
            <Link
              href="/sandbox"
              onClick={onClose}
              className="inline-flex items-center gap-2 bg-[#1a8750] hover:bg-[#146e41] text-white font-bold text-xs sm:text-sm px-5 py-3 rounded-full shadow-2xl transition active:scale-95"
            >
              <span>Coba Audit Sekarang</span>
            </Link>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 bg-white text-[#0b0f10] hover:bg-[#f1f0eb] font-extrabold text-xs sm:text-sm px-5 py-3 rounded-full shadow-2xl transition cursor-pointer active:scale-95"
            >
              <span>Slide Berikutnya</span>
              <span>→</span>
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
