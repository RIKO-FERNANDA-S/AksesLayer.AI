// src/components/landing/QuickTour.tsx
"use client";

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";

const EASE_CUSTOM = [0.76, 0, 0.24, 1] as const;

interface QuickTourProps {
  isOpen: boolean;
  onClose: () => void;
}

interface TourSlide {
  id: number;
  client: string;
  category: string;
  result: string;
  description: string;
  image: string;
}

const TOUR_SLIDES: TourSlide[] = [
  {
    id: 1,
    client: "Peryton Film",
    category: "High-End Video Production",
    result: "95 Anfragen in 30 Tagen",
    description: "Kompletter Relaunch mit interaktivem Showreel-Player und konversionsoptimiertem Anfrage-Trichter.",
    image: "https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=1400&q=80",
  },
  {
    id: 2,
    client: "Dermetics",
    category: "Ästhetische Medizin & Dermatologie",
    result: "3.4x mehr Erstberatungen",
    description: "Elegante Typografie, flüsterleise Ladezeiten unter 0.8s und nahtlose Online-Terminvergabe.",
    image: "https://images.unsplash.com/photo-1576765608535-5f04d1e3f289?auto=format&fit=crop&w=1400&q=80",
  },
  {
    id: 3,
    client: "SP Akademie",
    category: "B2B Weiterbildung & Coaching",
    result: "Von 0 auf 120+ Buchungen/Monat",
    description: "Skalierbare Plattform mit automatisiertem Onboarding und interaktiven Modul-Übersichten.",
    image: "https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=1400&q=80",
  },
];

const SLIDE_DURATION_MS = 6600; // ~6.6s x 3 = ~20s total

export function QuickTour({ isOpen, onClose }: QuickTourProps) {
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const startTimeRef = useRef<number>(0);
  const elapsedBeforePauseRef = useRef<number>(0);
  const animationFrameRef = useRef<number | null>(null);

  // Close on ESC & lock body scroll
  useEffect(() => {
    if (!isOpen) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") handleNext();
      if (e.key === "Space") setIsPaused((p) => !p);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  // Auto-pause when tab is inactive
  useEffect(() => {
    if (!isOpen) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        setIsPaused(true);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [isOpen]);

  // Progress timer loop
  useEffect(() => {
    if (!isOpen) {
      setCurrentSlideIndex(0);
      setProgress(0);
      elapsedBeforePauseRef.current = 0;
      return;
    }

    if (isPaused) {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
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
            onClose(); // Auto complete tour after 3 slides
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
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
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
          aria-label="Blitztour 20 Sekunden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4 }}
          className="fixed inset-0 z-50 bg-[#0b0f10] text-white flex flex-col justify-between overflow-hidden"
        >
          {/* Top Progress Bars (3 Segmented Bars for 3 Slides) */}
          <div className="absolute top-0 left-0 right-0 z-20 px-6 sm:px-12 pt-6 pb-4 bg-gradient-to-b from-black/80 to-transparent flex flex-col gap-4">
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {TOUR_SLIDES.map((slide, idx) => (
                <div
                  key={slide.id}
                  className="h-1 sm:h-1.5 bg-white/20 rounded-full overflow-hidden"
                >
                  <div
                    className="h-full bg-emerald-400 transition-all duration-75"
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

            {/* Header Controls */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] sm:text-xs font-bold px-2.5 py-1 rounded-full uppercase tracking-wider">
                  Blitztour · 20 Sek.
                </span>
                <span className="text-xs text-white/70 font-mono">
                  Slide {currentSlideIndex + 1} von {TOUR_SLIDES.length}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {/* Pause / Resume */}
                <button
                  type="button"
                  onClick={() => setIsPaused((p) => !p)}
                  className="bg-white/10 hover:bg-white/20 text-white text-xs font-semibold px-3 py-1.5 rounded-full transition cursor-pointer"
                >
                  {isPaused ? "▶ Fortsetzen" : "⏸ Pause"}
                </button>

                {/* Tour stoppen / schließen */}
                <button
                  type="button"
                  onClick={onClose}
                  className="bg-white text-[#0b0f10] hover:bg-white/90 text-xs font-bold px-3.5 py-1.5 rounded-full transition cursor-pointer active:scale-95"
                >
                  Tour stoppen ×
                </button>
              </div>
            </div>
          </div>

          {/* Slide Fullbleed Background with Crossfade + Scale (1.05 -> 1) */}
          <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentSlide.id}
                initial={{ opacity: 0, scale: 1.05 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.7, ease: EASE_CUSTOM }}
                className="absolute inset-0"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={currentSlide.image}
                  alt={currentSlide.client}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
              </motion.div>
            </AnimatePresence>

            {/* Slide Text Content overlay */}
            <div className="relative z-10 max-w-4xl px-6 sm:px-12 text-left self-end pb-16 sm:pb-20 w-full">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentSlide.id}
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.5, delay: 0.15, ease: EASE_CUSTOM }}
                  className="flex flex-col gap-2 sm:gap-3"
                >
                  <span className="text-xs sm:text-sm font-mono text-emerald-400 font-bold uppercase tracking-widest">
                    {currentSlide.category}
                  </span>
                  <h3 className="text-3xl sm:text-6xl font-black uppercase tracking-tight text-white">
                    {currentSlide.client}
                  </h3>
                  <div className="inline-flex items-center gap-2 bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-black text-sm sm:text-xl px-4 py-2 rounded-xl w-fit">
                    <span>⚡</span>
                    <span>{currentSlide.result}</span>
                  </div>
                  <p className="text-xs sm:text-base text-white/80 max-w-xl leading-relaxed mt-1">
                    {currentSlide.description}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          {/* Bottom Bar: Manual Next Button */}
          <div className="absolute bottom-6 right-6 sm:right-12 z-20 flex items-center gap-3">
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 bg-white text-[#0b0f10] hover:bg-[#f1f0eb] font-extrabold text-xs sm:text-sm px-5 py-3 rounded-full shadow-2xl transition cursor-pointer active:scale-95"
            >
              <span>Weiter</span>
              <span>→</span>
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
