// components/landing/Hero.tsx
"use client";

import React from "react";
import { motion } from "framer-motion";
import { CTAButtons } from "./CTAButtons";

const EASE_AWWWARDS = [0.16, 1, 0.3, 1] as const;

interface HeroProps {
  onStartTour: () => void;
  isTourActive?: boolean;
}

/**
 * Helper untuk Split-Text Masked Reveal per-huruf/karakter
 * Setiap karakter dibungkus container overflow:hidden dan dianimasikan
 * dari y: 110%, rotate: 2deg -> y: 0%, rotate: 0deg dengan stagger 0.03s
 */
function SplitTextWord({
  text,
  startIndex = 0,
  className = "",
}: {
  text: string;
  startIndex?: number;
  className?: string;
}) {
  const characters = text.split("");

  return (
    <span className={`inline-flex flex-wrap ${className}`} aria-label={text}>
      {characters.map((char, idx) => {
        const globalIndex = startIndex + idx;
        return (
          <span
            key={`${char}-${idx}`}
            className="inline-block overflow-hidden align-bottom pb-[0.04em] -mb-[0.04em]"
          >
            <motion.span
              initial={{ y: "110%", rotate: 2 }}
              animate={{ y: "0%", rotate: 0 }}
              transition={{
                duration: 0.78,
                delay: 0.06 + globalIndex * 0.03,
                ease: EASE_AWWWARDS,
              }}
              className="inline-block will-change-transform"
            >
              {char === " " ? "\u00A0" : char}
            </motion.span>
          </span>
        );
      })}
    </span>
  );
}

export function Hero({ onStartTour, isTourActive = false }: HeroProps) {
  return (
    <section
      id="main-content"
      className="relative min-h-screen flex flex-col justify-between pt-20 sm:pt-24 pb-4 sm:pb-6 px-5 sm:px-10 lg:px-14 max-w-[1440px] mx-auto w-full overflow-hidden"
    >
      {/* Subtle Ambient Emerald Glow di Latar Belakang */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[320px] sm:w-[680px] h-[320px] sm:h-[680px] bg-[radial-gradient(ellipse_at_center,rgba(26,135,80,0.18)_0%,rgba(11,15,16,0)_70%)] pointer-events-none -z-10" />

      {/* AREA UTAMA HERO (Tengah, Full-Height Flex/Grid) */}
      <div className="my-auto py-4 sm:py-6 flex flex-col justify-center">
        {/* HEADLINE DISPLAY MASIF: clamp(3rem, 8vw, 7.5rem), line-height: 0.95, letter-spacing: -0.04em */}
        <h1 className="select-none flex flex-col gap-1 sm:gap-2 font-black uppercase tracking-[-0.04em] leading-[0.95] text-white text-[clamp(2.85rem,8vw,7.5rem)]">
          {/* Baris 1: KITA KAWAL + Inline Pill Badge */}
          <span className="flex flex-wrap items-center gap-x-3 sm:gap-x-5">
            <SplitTextWord text="KITA KAWAL" startIndex={0} />

            {/* Inline Pill Badge: Muncul dengan scale 0.9 -> 1 dan fade-up (-=0.4s overlap) */}
            <motion.span
              initial={{ opacity: 0, scale: 0.9, y: 24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{
                duration: 0.65,
                delay: 0.32,
                ease: EASE_AWWWARDS,
              }}
              className="inline-flex items-center gap-2 bg-[#101617]/95 border border-white/20 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full shadow-2xl align-middle tracking-normal leading-none"
            >
              <span className="w-2 h-2 rounded-full bg-[#3fb877] animate-pulse" />
              <span className="text-xs sm:text-sm font-black text-white">
                5.0
              </span>
              <span className="text-xs sm:text-sm text-amber-400 tracking-widest font-mono">
                ★★★★★
              </span>
              <span className="hidden md:inline-block text-[11px] font-mono font-bold text-[#3fb877] border-l border-white/15 pl-2">
                STANDAR BNPB
              </span>
            </motion.span>
          </span>

          {/* Baris 2: EVAKUASI + 3 Kartu Mengambang / Visual Frame + LANSIA & DIFABEL. */}
          <span className="flex flex-wrap items-center justify-between gap-y-3 gap-x-4 sm:gap-x-6 pt-1">
            <span className="inline-flex items-center gap-3 sm:gap-5 flex-wrap">
              <SplitTextWord text="WARGA" startIndex={10} />

              {/* Kluster 3 Kartu Preview Tilted (Gaya weflash.studio) */}
              <motion.span
                initial={{ opacity: 0, scale: 0.9, y: 24 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                whileHover={{ scale: 1.04, rotate: 0 }}
                transition={{
                  duration: 0.65,
                  delay: 0.42,
                  ease: EASE_AWWWARDS,
                }}
                onClick={onStartTour}
                role="button"
                tabIndex={0}
                aria-label="Lihat pratinjau 3 skenario lapangan"
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") onStartTour();
                }}
                className="relative inline-flex items-center -rotate-2 sm:-rotate-3 group cursor-pointer align-middle tracking-normal leading-normal font-sans normal-case my-1"
              >
                {/* Kartu 1: Bencana & Rintangan */}
                <span className="relative w-28 sm:w-36 h-16 sm:h-20 rounded-xl bg-[#12181a] border border-white/20 p-1.5 sm:p-2 shadow-2xl flex flex-col justify-between z-10 -mr-5 sm:-mr-6 group-hover:-translate-x-1.5 transition-transform duration-300">
                  <span className="flex items-center justify-between">
                    <span className="bg-[#dc2626]/20 text-[#ff7a6b] border border-[#dc2626]/40 text-[7px] sm:text-[8px] font-bold px-1.5 py-0.5 rounded-full uppercase">
                      ● Gempa
                    </span>
                    <span className="text-[8px] text-[#ff7a6b] font-mono font-bold">
                      +30
                    </span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg overflow-hidden flex-shrink-0 border border-white/10 block">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="https://images.unsplash.com/photo-1547683905-f686c993aae5?auto=format&fit=crop&w=200&q=80"
                        alt="Retakan Gempa"
                        className="w-full h-full object-cover"
                      />
                    </span>
                    <span className="text-left overflow-hidden block">
                      <span className="block text-[9px] sm:text-[10px] font-bold text-white truncate">
                        Akses Putus
                      </span>
                      <span className="block text-[7px] sm:text-[8px] text-gray-400 truncate">
                        Deteksi Puing
                      </span>
                    </span>
                  </span>
                </span>

                {/* Kartu 2: Lansia & Kursi Roda */}
                <span className="relative w-32 sm:w-40 h-18 sm:h-22 rounded-xl bg-white text-[#0b0f10] p-1.5 sm:p-2 shadow-2xl flex flex-col justify-between z-20 -mr-5 sm:-mr-6 group-hover:scale-105 transition-transform duration-300">
                  <span className="flex items-center justify-between">
                    <span className="bg-[#1a8750]/15 text-[#1a8750] text-[7px] sm:text-[8px] font-extrabold px-1.5 py-0.5 rounded-full uppercase">
                      ● Prioritas 1
                    </span>
                    <span className="text-[8px] text-[#1a8750] font-mono font-black">
                      45%
                    </span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg overflow-hidden flex-shrink-0 border border-black/10 block">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="https://images.unsplash.com/photo-1576765608535-5f04d1e3f289?auto=format&fit=crop&w=200&q=80"
                        alt="Lansia Kursi Roda"
                        className="w-full h-full object-cover"
                      />
                    </span>
                    <span className="text-left overflow-hidden block">
                      <span className="block text-[9px] sm:text-[10px] font-extrabold text-[#0b0f10] truncate">
                        Kursi Roda
                      </span>
                      <span className="block text-[7px] sm:text-[8px] text-gray-600 truncate">
                        2 Relawan Siaga
                      </span>
                    </span>
                  </span>
                </span>

                {/* Kartu 3: Relawan RT */}
                <span className="relative w-28 sm:w-36 h-16 sm:h-20 rounded-xl bg-[#101617] border border-white/20 p-1.5 sm:p-2 shadow-2xl flex flex-col justify-between z-30 group-hover:translate-x-1.5 transition-transform duration-300">
                  <span className="flex items-center justify-between">
                    <span className="bg-[#3fb877]/20 text-[#3fb877] text-[7px] sm:text-[8px] font-bold px-1.5 py-0.5 rounded-full uppercase">
                      ● RT Siaga
                    </span>
                    <span className="text-[8px] text-[#3fb877] font-mono font-bold">
                      Valid
                    </span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg overflow-hidden flex-shrink-0 border border-white/10 block">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=200&q=80"
                        alt="Relawan Warga"
                        className="w-full h-full object-cover"
                      />
                    </span>
                    <span className="text-left overflow-hidden block">
                      <span className="block text-[9px] sm:text-[10px] font-bold text-white truncate">
                        Jemput Cepat
                      </span>
                      <span className="block text-[7px] sm:text-[8px] text-gray-400 truncate">
                        Peta Rute Aman
                      </span>
                    </span>
                  </span>
                </span>
              </motion.span>
            </span>

            <SplitTextWord
              text="LANSIA & DIFABEL."
              startIndex={15}
              className="ml-auto text-right"
            />
          </span>
        </h1>

        {/* SUBHEADLINE & DUA TOMBOL CTA BERDAMPINGAN */}
        <div className="mt-6 sm:mt-8 pt-6 border-t border-white/12 grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
          {/* Subheadline: Maksimal 2-3 baris dengan opacity 0.8 & animasi overlap (-=0.4s) */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{
              duration: 0.65,
              delay: 0.42,
              ease: EASE_AWWWARDS,
            }}
            className="lg:col-span-5 text-left"
          >
            <p className="text-xs sm:text-sm md:text-base text-white/80 leading-relaxed max-w-lg font-normal">
              Audit cepat rintangan kamar tidur dan jalur evakuasi teras bagi
              lansia serta penyandang disabilitas. Didukung AI Sensor tertutup
              standar BNPB tanpa risiko halusinasi.
            </p>
          </motion.div>

          {/* Dua Tombol CTA Berdampingan (Stacked Vertikal di Mobile < 640px) */}
          <div className="lg:col-span-7 flex justify-start lg:justify-end w-full">
            <CTAButtons
              onStartTour={onStartTour}
              isTourActive={isTourActive}
              primaryText="Mulai Audit Ruangan Warga"
              primaryHref="/sandbox"
              secondaryText="Mulai Tur Cepat · 20 Detik"
            />
          </div>
        </div>
      </div>

      {/* INDIKATOR BAWAH HERO (Tepat di batas bawah layar 100vh) */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.85, ease: EASE_AWWWARDS }}
        className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-[11px] font-mono text-white/50"
      >
        {/* Pratinjau Standar / Klien di Batas Bawah 100vh */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-5">
          <span className="text-[#3fb877] font-bold flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#3fb877]" />
            ZERO-HALLUCINATION ENGINE
          </span>
          <span className="hidden sm:inline">•</span>
          <span className="hidden sm:inline">PEDOMAN KURSI RODA PUPR (90 CM)</span>
          <span className="hidden md:inline">•</span>
          <span className="hidden md:inline">PRIVASI TANPA REKAM MEDIS</span>
        </div>

        {/* Indikator Scroll Minimalis */}
        <a
          href="#showcase"
          className="inline-flex items-center gap-2 text-white/70 hover:text-white transition-colors group"
        >
          <span>Gulir Lihat Bukti Lapangan</span>
          <span className="w-5 h-5 rounded-full border border-white/25 flex items-center justify-center text-[10px] group-hover:translate-y-0.5 transition-transform">
            ↓
          </span>
        </a>
      </motion.div>
    </section>
  );
}
