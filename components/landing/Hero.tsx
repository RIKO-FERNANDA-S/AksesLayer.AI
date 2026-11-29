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
 * Screen-reader safe Split-Text Masked Reveal:
 * Seluruh span anak diberi aria-hidden="true" sementara pembaca layar
 * membaca aria-label utuh pada elemen induk <h1>.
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
    <span className={`inline-flex flex-wrap ${className}`} aria-hidden="true">
      {characters.map((char, idx) => {
        const globalIndex = startIndex + idx;
        return (
          <span
            key={`${char}-${idx}`}
            aria-hidden="true"
            className="inline-block overflow-hidden align-bottom pb-[0.04em] -mb-[0.04em]"
          >
            <motion.span
              aria-hidden="true"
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
      aria-labelledby="hero-main-heading"
      className="relative min-h-screen flex flex-col justify-between pt-20 sm:pt-24 pb-4 sm:pb-6 px-5 sm:px-10 lg:px-14 max-w-[1440px] mx-auto w-full overflow-hidden"
    >
      {/* Subtle Ambient Emerald Glow di Latar Belakang */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[320px] sm:w-[680px] h-[320px] sm:h-[680px] bg-[radial-gradient(ellipse_at_center,rgba(26,135,80,0.18)_0%,rgba(11,15,16,0)_70%)] pointer-events-none -z-10" />

      {/* AREA UTAMA HERO (Tengah, Full-Height Flex/Grid) */}
      <div className="my-auto py-4 sm:py-6 flex flex-col justify-center">
        {/* HEADLINE DISPLAY MASIF: Screen-reader safe dengan aria-label penuh pada <h1> */}
        <h1
          id="hero-main-heading"
          aria-label="Kita Kawal Warga Lansia dan Difabel. Rating Keandalan 5.0 Bintang Standar BNPB."
          className="select-none flex flex-col gap-1 sm:gap-2 font-black uppercase tracking-[-0.04em] leading-[0.95] text-white text-[clamp(2.85rem,8vw,7.5rem)]"
        >
          {/* Baris 1: KITA KAWAL + Inline Pill Badge */}
          <span className="flex flex-wrap items-center gap-x-3 sm:gap-x-5">
            <SplitTextWord text="KITA KAWAL" startIndex={0} />

            {/* Inline Pill Badge: Muncul dengan scale 0.9 -> 1 dan fade-up (-=0.4s overlap) */}
            <motion.span
              aria-hidden="true"
              initial={{ opacity: 0, scale: 0.9, y: 24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{
                duration: 0.65,
                delay: 0.32,
                ease: EASE_AWWWARDS,
              }}
              className="inline-flex items-center gap-2 bg-[#101617]/95 border border-white/25 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full shadow-2xl align-middle tracking-normal leading-none"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-[#3fb877] animate-pulse" />
              <span className="text-xs sm:text-sm font-black text-white">
                5.0
              </span>
              <span className="text-xs sm:text-sm text-amber-400 tracking-widest font-mono">
                ★★★★★
              </span>
              <span className="hidden md:inline-block text-xs font-mono font-bold text-[#3fb877] border-l border-white/20 pl-2">
                STANDAR BNPB
              </span>
            </motion.span>
          </span>

          {/* Baris 2: WARGA + 3 Kartu Mengambang + LANSIA & DIFABEL. */}
          <span className="flex flex-wrap items-center justify-between gap-y-3 gap-x-4 sm:gap-x-6 pt-1">
            <span className="inline-flex items-center gap-3 sm:gap-5 flex-wrap">
              <SplitTextWord text="WARGA" startIndex={10} />

              {/* Kluster 3 Kartu Preview Tilted (Target sentuh >= 48x48px, focus-visible jelas) */}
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
                aria-label="Buka tur cepat 20 detik untuk melihat 3 skenario evakuasi lapangan"
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onStartTour();
                  }
                }}
                className="relative inline-flex items-center -rotate-2 sm:-rotate-3 group cursor-pointer align-middle tracking-normal leading-normal font-sans normal-case my-1 rounded-2xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#3fb877] focus-visible:ring-offset-4 focus-visible:ring-offset-[#0b0f10]"
              >
                {/* Kartu 1: Bencana & Rintangan */}
                <span className="relative w-28 sm:w-36 h-16 sm:h-20 rounded-xl bg-[#12181a] border border-white/20 p-1.5 sm:p-2 shadow-2xl flex flex-col justify-between z-10 -mr-5 sm:-mr-6 group-hover:-translate-x-1.5 transition-transform duration-300">
                  <span className="flex items-center justify-between">
                    <span className="bg-[#dc2626]/25 text-[#ff7a6b] border border-[#dc2626]/40 text-[8px] font-bold px-1.5 py-0.5 rounded-full uppercase">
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
                        alt="Retakan jalan akibat gempa"
                        className="w-full h-full object-cover"
                      />
                    </span>
                    <span className="text-left overflow-hidden block">
                      <span className="block text-[9px] sm:text-[10px] font-bold text-white truncate">
                        Akses Putus
                      </span>
                      <span className="block text-[8px] text-gray-300 truncate">
                        Deteksi Puing
                      </span>
                    </span>
                  </span>
                </span>

                {/* Kartu 2: Lansia & Kursi Roda */}
                <span className="relative w-32 sm:w-40 h-18 sm:h-22 rounded-xl bg-white text-[#0b0f10] p-1.5 sm:p-2 shadow-2xl flex flex-col justify-between z-20 -mr-5 sm:-mr-6 group-hover:scale-105 transition-transform duration-300">
                  <span className="flex items-center justify-between">
                    <span className="bg-[#1a8750]/15 text-[#1a8750] text-[8px] font-extrabold px-1.5 py-0.5 rounded-full uppercase">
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
                        alt="Lansia pengguna kursi roda"
                        className="w-full h-full object-cover"
                      />
                    </span>
                    <span className="text-left overflow-hidden block">
                      <span className="block text-[9px] sm:text-[10px] font-extrabold text-[#0b0f10] truncate">
                        Kursi Roda
                      </span>
                      <span className="block text-[8px] text-gray-700 truncate">
                        2 Relawan Siaga
                      </span>
                    </span>
                  </span>
                </span>

                {/* Kartu 3: Relawan RT */}
                <span className="relative w-28 sm:w-36 h-16 sm:h-20 rounded-xl bg-[#101617] border border-white/20 p-1.5 sm:p-2 shadow-2xl flex flex-col justify-between z-30 group-hover:translate-x-1.5 transition-transform duration-300">
                  <span className="flex items-center justify-between">
                    <span className="bg-[#3fb877]/20 text-[#3fb877] text-[8px] font-bold px-1.5 py-0.5 rounded-full uppercase">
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
                        alt="Relawan gotong royong warga"
                        className="w-full h-full object-cover"
                      />
                    </span>
                    <span className="text-left overflow-hidden block">
                      <span className="block text-[9px] sm:text-[10px] font-bold text-white truncate">
                        Jemput Cepat
                      </span>
                      <span className="block text-[8px] text-gray-300 truncate">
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

        {/* SUBHEADLINE (Min 18px & Kontras Tinggi >= 7:1 untuk Lansia) & DUA TOMBOL CTA */}
        <div className="mt-6 sm:mt-8 pt-6 border-t border-white/15 grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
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
            <p className="text-[18px] sm:text-[19px] text-[#f3f4f1]/90 leading-[1.6] max-w-xl font-normal">
              Audit cepat rintangan kamar tidur dan jalur evakuasi teras bagi
              lansia serta penyandang disabilitas. Didukung AI Sensor tertutup
              standar BNPB tanpa risiko halusinasi.
            </p>
          </motion.div>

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
        className="pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-4 text-xs font-mono text-white/75"
      >
        <div className="flex flex-wrap items-center gap-3 sm:gap-5">
          <span className="text-[#3fb877] font-bold flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#3fb877]" />
            ZERO-HALLUCINATION ENGINE
          </span>
          <span className="hidden sm:inline" aria-hidden="true">
            •
          </span>
          <span className="hidden sm:inline">PEDOMAN KURSI RODA PUPR (90 CM)</span>
          <span className="hidden md:inline" aria-hidden="true">
            •
          </span>
          <span className="hidden md:inline">PRIVASI TANPA REKAM MEDIS</span>
        </div>

        <a
          href="#showcase"
          className="inline-flex items-center gap-2 min-h-[48px] px-3 rounded-lg text-white/85 hover:text-white transition-colors group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3fb877]"
        >
          <span>Gulir Lihat Bukti Lapangan</span>
          <span
            aria-hidden="true"
            className="w-6 h-6 rounded-full border border-white/30 flex items-center justify-center text-xs group-hover:translate-y-0.5 transition-transform"
          >
            ↓
          </span>
        </a>
      </motion.div>
    </section>
  );
}
