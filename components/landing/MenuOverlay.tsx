// components/landing/MenuOverlay.tsx
"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";

const EASE_AWWWARDS = [0.16, 1, 0.3, 1] as const;

interface MenuOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  brandName?: string;
  onOpenTour?: () => void;
}

export function MenuOverlay({
  isOpen,
  onClose,
  brandName = "KAWAL.AI",
  onOpenTour,
}: MenuOverlayProps) {
  // Kunci scroll body saat menu terbuka & tutup dengan tombol ESC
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
    { num: "01", title: "Audit Ruangan Warga", href: "/sandbox" },
    { num: "02", title: "Dasbor Prioritas RT", href: "/sandbox" },
    { num: "03", title: "Analitik BPBD & CSR", href: "/sandbox" },
    { num: "04", title: "Bukti & Katalog BNPB", href: "/#showcase" },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Menu Navigasi Utama"
          initial={{ clipPath: "inset(0 0 100% 0)" }}
          animate={{ clipPath: "inset(0 0 0% 0)" }}
          exit={{ clipPath: "inset(0 0 100% 0)" }}
          transition={{ duration: 0.65, ease: EASE_AWWWARDS }}
          className="fixed inset-0 z-50 bg-[#0b0f10] text-[#f3f4f1] flex flex-col justify-between p-6 sm:p-12 lg:p-16 overflow-y-auto"
        >
          {/* Top Bar di dalam Overlay */}
          <div className="flex items-center justify-between border-b border-white/10 pb-5">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#1a8750] text-white flex items-center justify-center font-black text-sm">
                K
              </div>
              <span className="font-extrabold text-base tracking-tight text-white">
                {brandName}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-2 bg-white/10 hover:bg-white text-white hover:text-[#0b0f10] text-xs sm:text-sm font-bold px-5 py-2.5 rounded-full transition-colors cursor-pointer active:scale-95 focus:outline-none focus:ring-2 focus:ring-white"
            >
              <span>Tutup Menu</span>
              <span>✕</span>
            </button>
          </div>

          {/* Grid Navigasi Utama (Staggered Reveal) */}
          <div className="my-auto py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Kolom Kiri: Link Menu Besar (7 Kolom) */}
            <nav className="lg:col-span-7 flex flex-col gap-3 sm:gap-5">
              {mainNavItems.map((item, idx) => (
                <div key={item.num} className="overflow-hidden">
                  <motion.div
                    initial={{ opacity: 0, y: 45 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      delay: 0.15 + idx * 0.07,
                      duration: 0.55,
                      ease: EASE_AWWWARDS,
                    }}
                  >
                    <Link
                      href={item.href}
                      onClick={onClose}
                      className="group flex items-center justify-between text-2xl sm:text-5xl font-black uppercase tracking-tight text-white hover:text-[#3fb877] transition-colors pb-3 border-b border-white/10"
                    >
                      <span className="group-hover:translate-x-3 transition-transform duration-300 inline-flex items-baseline gap-3">
                        <span className="text-xs sm:text-sm font-mono text-[#3fb877]">
                          {item.num}
                        </span>
                        <span>{item.title}</span>
                      </span>
                      <span className="text-xl sm:text-3xl text-white/40 group-hover:text-[#3fb877] group-hover:translate-x-1 group-hover:-translate-y-1 transition-all">
                        ↗
                      </span>
                    </Link>
                  </motion.div>
                </div>
              ))}

              {/* Tombol Pemicu Tur Cepat 20 Detik */}
              {onOpenTour && (
                <motion.button
                  type="button"
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.45, duration: 0.5, ease: EASE_AWWWARDS }}
                  onClick={() => {
                    onClose();
                    onOpenTour();
                  }}
                  className="text-left text-xl sm:text-3xl font-extrabold uppercase tracking-tight text-[#3fb877] hover:text-white transition-colors flex items-center gap-3 pt-3 cursor-pointer"
                >
                  <span>▶ Mulai Tur Cepat · 20 Detik (Interaktif)</span>
                </motion.button>
              )}
            </nav>

            {/* Kolom Kanan: Link Sekunder & Kartu Aksi Cepat (5 Kolom) */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-8 lg:pl-10 lg:border-l border-white/10">
              <div className="flex flex-col gap-3">
                <span className="text-xs uppercase font-mono tracking-widest text-[#3fb877] font-bold">
                  Panduan &amp; Standar Keselamatan
                </span>
                <div className="flex flex-col gap-2 text-sm sm:text-base">
                  <Link
                    href="/sandbox"
                    onClick={onClose}
                    className="font-bold text-white/80 hover:text-white hover:translate-x-1 transition-all"
                  >
                    Simulasi Kamera HP (Kompresi &lt;150 KB)
                  </Link>
                  <Link
                    href="/sandbox"
                    onClick={onClose}
                    className="font-bold text-white/80 hover:text-white hover:translate-x-1 transition-all"
                  >
                    Verifikasi Human-in-the-Loop Keluarga
                  </Link>
                  <Link
                    href="/sandbox"
                    onClick={onClose}
                    className="font-bold text-white/80 hover:text-white hover:translate-x-1 transition-all"
                  >
                    Rumus Deterministik S_priority BNPB
                  </Link>
                </div>
              </div>

              {/* Kartu CTA Audit Langsung */}
              <div className="bg-[#12181a] border border-white/15 p-6 rounded-2xl shadow-xl flex flex-col gap-3">
                <span className="text-xs font-bold uppercase tracking-wider text-[#3fb877]">
                  Siaga Bencana Inklusif · 100% Gratis
                </span>
                <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
                  Cek kesiapan kamar tidur lansia dan jalur kursi roda di rumah
                  Anda kurang dari 3 menit tanpa menyimpan rekam medis pribadi.
                </p>
                <Link
                  href="/sandbox"
                  onClick={onClose}
                  className="inline-flex items-center justify-center gap-2 bg-[#1a8750] hover:bg-[#157343] text-white font-bold text-xs sm:text-sm py-3.5 px-5 rounded-xl shadow-lg transition active:scale-95 mt-1"
                >
                  <span>Buka Aplikasi Audit Sekarang</span>
                  <span>→</span>
                </Link>
              </div>
            </div>
          </div>

          {/* Footer di dalam Menu */}
          <div className="pt-5 border-t border-white/10 flex flex-wrap items-center justify-between text-xs text-white/60 gap-4">
            <div className="flex flex-wrap items-center gap-4 font-medium">
              <span>Standar Mitigasi BNPB &amp; PUPR</span>
              <span>•</span>
              <span>Arkavidia 11.0 — AI for Inclusive Access</span>
            </div>

            <div className="flex items-center gap-2 bg-white/5 border border-white/15 px-3 py-1 rounded-full text-xs font-bold text-white">
              <span className="text-[#3fb877]">ID</span>
              <span>/</span>
              <span className="text-white/50">WCAG 2.1 AA</span>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
