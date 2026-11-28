// src/components/landing/MenuOverlay.tsx
"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";

const EASE_CUSTOM = [0.76, 0, 0.24, 1] as const;

interface MenuOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  brandName?: string;
  onOpenTour?: () => void;
}

export function MenuOverlay({
  isOpen,
  onClose,
  brandName = "WE FLASH",
  onOpenTour,
}: MenuOverlayProps) {
  // Lock body scroll when open & close on ESC key
  useEffect(() => {
    if (isOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          onClose();
        }
      };

      window.addEventListener("keydown", handleKeyDown);
      return () => {
        document.body.style.overflow = originalOverflow;
        window.removeEventListener("keydown", handleKeyDown);
      };
    }
  }, [isOpen, onClose]);

  const mainNavItems = [
    { title: "Projekte", href: "/#showcase" },
    { title: "Webdesign", href: "/sandbox" },
    { title: "SEO & GEO", href: "/sandbox" },
    { title: "Über uns", href: "/#about" },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Hauptmenü"
          initial={{ y: "-100%" }}
          animate={{ y: 0 }}
          exit={{ y: "-100%" }}
          transition={{ duration: 0.6, ease: EASE_CUSTOM }}
          className="fixed inset-0 z-50 bg-[#0b0f10] text-[#f3f4f1] flex flex-col justify-between p-6 sm:p-12 lg:p-16 overflow-y-auto"
        >
          {/* Top Bar inside Overlay */}
          <div className="flex items-center justify-between border-b border-white/10 pb-6">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-white text-[#0b0f10] flex items-center justify-center font-black text-sm">
                ⚡
              </div>
              <span className="font-extrabold text-base tracking-tight text-white">
                {brandName}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-full transition cursor-pointer active:scale-95 focus:outline-none focus:ring-2 focus:ring-white"
            >
              <span>Schließen</span>
              <span>✕</span>
            </button>
          </div>

          {/* Main Navigation Grid */}
          <div className="my-auto py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Primary Colossal Links (7 Kolom) */}
            <nav className="lg:col-span-7 flex flex-col gap-4 sm:gap-6">
              {mainNavItems.map((item, idx) => (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0, y: 40 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    delay: 0.15 + idx * 0.07,
                    duration: 0.5,
                    ease: EASE_CUSTOM,
                  }}
                >
                  <Link
                    href={item.href}
                    onClick={onClose}
                    className="group flex items-center justify-between text-3xl sm:text-6xl font-black uppercase tracking-tight text-white hover:text-emerald-400 transition-colors pb-2 border-b border-white/10"
                  >
                    <span className="group-hover:translate-x-3 transition-transform duration-300 inline-block">
                      {item.title}
                    </span>
                    <span className="text-xl sm:text-3xl text-white/40 group-hover:text-emerald-400 group-hover:translate-x-1 group-hover:-translate-y-1 transition-all">
                      ↗
                    </span>
                  </Link>
                </motion.div>
              ))}

              {/* Blitztour Trigger Link */}
              {onOpenTour && (
                <motion.button
                  type="button"
                  initial={{ opacity: 0, y: 40 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.45, duration: 0.5, ease: EASE_CUSTOM }}
                  onClick={() => {
                    onClose();
                    onOpenTour();
                  }}
                  className="text-left text-2xl sm:text-4xl font-extrabold uppercase tracking-tight text-[#3fb877] hover:text-white transition-colors flex items-center gap-3 pt-4 cursor-pointer"
                >
                  <span>▶ Blitztour starten (20 Sek.)</span>
                </motion.button>
              )}
            </nav>

            {/* Secondary Links & Strategy Card (5 Kolom) */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-8 lg:pl-10 lg:border-l border-white/10">
              {/* Secondary Navigation */}
              <div className="flex flex-col gap-3">
                <span className="text-xs uppercase font-mono tracking-widest text-emerald-400 font-bold">
                  Weitere Bereiche
                </span>
                <div className="flex flex-col gap-2">
                  <Link
                    href="/sandbox"
                    onClick={onClose}
                    className="text-lg font-bold text-white/80 hover:text-white hover:translate-x-1 transition-all"
                  >
                    Kontakt
                  </Link>
                  <Link
                    href="/sandbox"
                    onClick={onClose}
                    className="text-lg font-bold text-white/80 hover:text-white hover:translate-x-1 transition-all"
                  >
                    Ratgeber &amp; Insights
                  </Link>
                  <Link
                    href="/sandbox"
                    onClick={onClose}
                    className="text-lg font-bold text-white/80 hover:text-white hover:translate-x-1 transition-all"
                  >
                    Karriere
                  </Link>
                </div>
              </div>

              {/* Strategy Booking Card */}
              <div className="bg-[#12181a] border border-white/15 p-6 rounded-2xl shadow-xl flex flex-col gap-3">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  Kostenloses Erstgespräch
                </span>
                <p className="text-sm text-white/80 leading-relaxed">
                  Free strategy call · no obligation, 30 min · phone or video. Wir analysieren deine aktuelle Webseite und zeigen Wachstumspotenziale auf.
                </p>
                <Link
                  href="/sandbox"
                  onClick={onClose}
                  className="inline-flex items-center justify-center gap-2 bg-[#1a8750] hover:bg-[#157343] text-white font-bold text-xs sm:text-sm py-3 px-5 rounded-xl shadow-lg transition active:scale-95 mt-2"
                >
                  <span>Termin vereinbaren</span>
                  <span>→</span>
                </Link>
              </div>
            </div>
          </div>

          {/* Footer inside Menu: Contact & Language Switcher */}
          <div className="pt-6 border-t border-white/10 flex flex-wrap items-center justify-between text-xs text-white/60 gap-4">
            <div className="flex flex-wrap items-center gap-4 sm:gap-6 font-medium">
              <a
                href="mailto:hallo@weflash.studio"
                className="hover:text-white transition"
              >
                hallo@weflash.studio
              </a>
              <span>•</span>
              <a
                href="https://wa.me/6281234567890"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition"
              >
                WhatsApp Direkt
              </a>
              <span>•</span>
              <span className="hover:text-white transition cursor-pointer">
                Instagram
              </span>
              <span>•</span>
              <span className="hover:text-white transition cursor-pointer">
                LinkedIn
              </span>
            </div>

            {/* Language Switch DE/EN */}
            <div className="flex items-center gap-2 bg-white/5 border border-white/15 px-3 py-1 rounded-full text-xs font-bold text-white">
              <span className="text-emerald-400">DE</span>
              <span>/</span>
              <span className="text-white/40 hover:text-white cursor-pointer transition">
                EN
              </span>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
