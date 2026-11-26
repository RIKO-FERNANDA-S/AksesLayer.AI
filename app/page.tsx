// src/app/page.tsx
"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";

// Definisi varian animasi Framer Motion (Easing cubic-bezier 0.16, 1, 0.3, 1 ala weflash.studio)
const easingWEFLASH = [0.16, 1, 0.3, 1] as const;

const containerStagger = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.12,
      delayChildren: 0.08,
    },
  },
};

const fadeUpItem = {
  hidden: { opacity: 0, y: 28 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.75,
      ease: easingWEFLASH,
    },
  },
};

export default function LandingPage() {
  // Navigation & Menu Overlay State
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolledPastHero, setScrolledPastHero] = useState(false);

  // Blitztour 20-Detik Modal State
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(1);

  // PWA Install Modal State
  const [pwaModalOpen, setPwaModalOpen] = useState(false);

  // Interactive Ecosystem Tabs
  const [activeTab, setActiveTab] = useState<"WARGA" | "HITL" | "ENGINE" | "RT_BPBD">("WARGA");

  // Accordion Step State
  const [expandedAccordion, setExpandedAccordion] = useState<number | null>(1);

  // Scroll Listener for Dynamic Header
  useEffect(() => {
    const handleScroll = () => {
      setScrolledPastHero(window.scrollY > 400);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <div className="min-h-screen bg-[#0b0f10] text-[#f3f4f1] font-sans selection:bg-[#1a8750] selection:text-white relative overflow-x-hidden">
      {/* =========================================================================
          1. FIXED MINIMAL HUD HEADER (Gaya weflash.studio)
          ========================================================================= */}
      <motion.header
        initial={{ y: -60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: easingWEFLASH }}
        className="fixed top-0 left-0 right-0 z-40 px-4 sm:px-8 py-3.5 flex items-center justify-between"
      >
        {/* Left: Circular Brand Logo Mark */}
        <Link
          href="/"
          className="group flex items-center gap-2.5 bg-[#101617]/90 backdrop-blur-md border border-[rgba(255,255,255,0.12)] px-3 py-1.5 rounded-full hover:border-[rgba(255,255,255,0.32)] transition shadow-lg"
        >
          <div className="w-7 h-7 rounded-full bg-[#1a8750] flex items-center justify-center text-white font-extrabold text-xs tracking-tighter group-hover:scale-105 transition">
            K
          </div>
          <span className="font-extrabold text-xs tracking-tight text-[#f3f4f1]">
            KAWAL<span className="text-[#3fb877]">.AI</span>
          </span>
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#3fb877] animate-pulse" />
        </Link>

        {/* Right: Dynamic Actions & Menu Toggle */}
        <div className="flex items-center gap-2">
          {/* Emergency Floating CTA (muncul saat scroll) */}
          <AnimatePresence>
            {scrolledPastHero && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9, y: -10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: -10 }}
                transition={{ duration: 0.3 }}
              >
                <Link
                  href="/sandbox"
                  className="hidden sm:inline-flex items-center gap-1.5 bg-[#ffffff] text-[#0b0f10] text-xs font-bold px-3.5 py-1.5 rounded-full hover:bg-[#f1f0eb] transition shadow-md active:scale-95"
                >
                  <span>⚡</span>
                  <span>Cek Rumah Sekarang</span>
                </Link>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Quick Demo Switcher Link */}
          <Link
            href="/sandbox"
            className="inline-flex items-center gap-1.5 bg-[#f56e0f] text-white text-xs font-bold px-3.5 py-1.5 rounded-full hover:bg-[#d95d07] transition shadow-md active:scale-95"
          >
            <span>Buka Aplikasi</span>
            <span className="text-[10px]">→</span>
          </Link>

          {/* Pill Squircle Menu Toggle Button */}
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle Menu"
            className="inline-flex items-center gap-1.5 bg-[#101617]/90 backdrop-blur-md border border-[rgba(255,255,255,0.16)] hover:border-[rgba(255,255,255,0.40)] text-[#f3f4f1] text-xs font-semibold px-3.5 py-1.5 rounded-full transition cursor-pointer active:scale-95"
          >
            <span>{menuOpen ? "Tutup" : "Menu"}</span>
            <span className="font-mono text-slate-400">{menuOpen ? "✕" : "="}</span>
          </button>
        </div>
      </motion.header>

      {/* FULLSCREEN MENU OVERLAY (Gaya weflash.studio) */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.35, ease: easingWEFLASH }}
            className="fixed inset-0 z-50 bg-[#f1f0eb] text-[#0b0f10] flex flex-col justify-between p-6 sm:p-12"
          >
            {/* Top Bar inside Overlay */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-[#0b0f10] text-white flex items-center justify-center font-bold text-sm">
                  K
                </div>
                <span className="font-extrabold text-sm tracking-tight text-[#0b0f10]">
                  KAWAL.AI
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="inline-flex items-center gap-1.5 bg-[#0b0f10] text-white text-xs font-bold px-4 py-2 rounded-full hover:bg-slate-800 transition cursor-pointer"
              >
                <span>Tutup Menu</span>
                <span>✕</span>
              </button>
            </div>

            {/* Giant Staggered Navigation Links */}
            <nav className="my-auto py-8 flex flex-col gap-3 sm:gap-6">
              {[
                { num: "01", label: "MODE WARGA (AUDIT DUAL-ZONE)", href: "/sandbox" },
                { num: "02", label: "DASHBOARD ADMIN RT (PRIORITAS)", href: "/sandbox" },
                { num: "03", label: "DASHBOARD BPBD & MITRA CSR", href: "/sandbox" },
              ].map((item, idx) => (
                <motion.div
                  key={item.num}
                  initial={{ opacity: 0, x: -30 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 + idx * 0.08, duration: 0.5, ease: easingWEFLASH }}
                >
                  <Link
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    className="group text-2xl sm:text-5xl font-black tracking-tight text-[#0b0f10] hover:text-[#1a8750] transition-colors flex items-center justify-between border-b border-[rgba(35,46,48,0.12)] pb-3"
                  >
                    <span>
                      {item.num}. {item.label}
                    </span>
                    <span className="text-xl sm:text-3xl group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform">
                      ↗
                    </span>
                  </Link>
                </motion.div>
              ))}
              <motion.button
                type="button"
                initial={{ opacity: 0, x: -30 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.35, duration: 0.5, ease: easingWEFLASH }}
                onClick={() => {
                  setMenuOpen(false);
                  setTourOpen(true);
                }}
                className="text-left text-2xl sm:text-5xl font-black tracking-tight text-[#6a7678] hover:text-[#0b0f10] transition-colors flex items-center justify-between pt-2 cursor-pointer"
              >
                <span>▶ TUR CEPAT 20 DETIK (DEMO)</span>
                <span className="text-lg sm:text-2xl font-normal">Preview</span>
              </motion.button>
            </nav>

            {/* Bottom Utility Row */}
            <div className="pt-6 border-t border-[rgba(35,46,48,0.14)] flex flex-wrap items-center justify-between text-xs text-[#6a7678] gap-4">
              <div>
                <p className="font-semibold text-[#0b0f10]">
                  Standar Mitigasi Inklusif BNPB &amp; PUPR
                </p>
                <p>Arkavidia 11.0 — Human-Centered Engineering in the AI Era</p>
              </div>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setPwaModalOpen(true);
                  }}
                  className="underline font-bold text-[#0b0f10] cursor-pointer"
                >
                  Panduan Pasang di HP
                </button>
                <span>•</span>
                <Link href="/sandbox" className="text-[#1a8750] font-bold">
                  Buka Prototipe Langsung →
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* =========================================================================
          2. HERO SECTION — STAGGERED 3-ROW LAYOUT & TILT FRAME (Gaya weflash.studio)
          ========================================================================= */}
      <section className="relative min-h-[100svh] flex flex-col justify-between pt-24 pb-12 px-4 sm:px-8 max-w-7xl mx-auto">
        {/* Subtle Ambient Emerald Glow di belakang hero */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[350px] sm:w-[650px] h-[350px] sm:h-[650px] bg-[radial-gradient(ellipse_at_center,rgba(26,135,80,0.18)_0%,rgba(11,15,16,0)_70%)] pointer-events-none -z-10" />

        {/* Eyebrow Micro-Label */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.05 }}
          className="flex items-center gap-2 pt-2 pb-4"
        >
          <span className="inline-block w-2 h-2 rounded-full bg-[#1a8750]" />
          <span className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.14em] text-[#3fb877]">
            AI Sensor Closed-Vocabulary · Standar BNPB &amp; PUPR
          </span>
        </motion.div>

        {/* Typographic Hero Grid: 3 Baris Monumental Staggered */}
        <motion.div
          variants={containerStagger}
          initial="hidden"
          animate="visible"
          className="my-auto py-6 sm:py-10 select-none"
        >
          {/* Baris 1: Rata Kiri */}
          <motion.div variants={fadeUpItem} className="text-left">
            <h1 className="text-4xl sm:text-7xl lg:text-[5.5rem] font-extrabold tracking-[-0.04em] leading-[0.96] text-[#f3f4f1]">
              KAWAL EVAKUASI
            </h1>
          </motion.div>

          {/* Baris 2: Tengah-Kiri + 3D Tilt Visual Frame */}
          <motion.div
            variants={fadeUpItem}
            className="flex flex-wrap items-center gap-3 sm:gap-6 my-2 sm:my-3"
          >
            <h2 className="text-4xl sm:text-7xl lg:text-[5.5rem] font-extrabold tracking-[-0.04em] leading-[0.96] text-[#f3f4f1]">
              WARGA
            </h2>

            {/* 3D Tilted Visual Frame (Signature weflash.studio Hero Tilt dengan Footage Nyata) */}
            <motion.div
              whileHover={{ scale: 1.04, rotate: 0 }}
              transition={{ duration: 0.35, ease: easingWEFLASH }}
              className="inline-flex items-center gap-3 bg-[#192124] border border-[rgba(255,255,255,0.22)] p-2 sm:p-2.5 rounded-2xl shadow-2xl transform -rotate-2 cursor-pointer overflow-hidden group"
            >
              {/* Thumbnail Footage Kursi Roda Nyata */}
              <div className="relative w-12 h-12 rounded-xl overflow-hidden border border-[rgba(255,255,255,0.15)] flex-shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="https://images.unsplash.com/photo-1576765608535-5f04d1e3f289?auto=format&fit=crop&w=200&q=80"
                  alt="Akses Kursi Roda Lansia"
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                />
                <span className="absolute inset-0 bg-black/20" />
              </div>
              <div className="text-left pr-2">
                <span className="block text-[10px] uppercase font-mono text-[#3fb877] font-bold">
                  DUAL-ZONE AI SENSOR
                </span>
                <span className="block text-xs font-bold text-white">
                  Kamar &amp; Gang Terverifikasi
                </span>
              </div>
              {/* Stamp Badge Mini */}
              <span className="bg-[#1a8750] text-white text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-sm">
                AMAN.
              </span>
            </motion.div>
          </motion.div>

          {/* Baris 3: Rata Kanan */}
          <motion.div variants={fadeUpItem} className="text-right">
            <h2 className="text-4xl sm:text-7xl lg:text-[5.5rem] font-extrabold tracking-[-0.04em] leading-[0.96] text-[#6a7678]">
              LANSIA &amp; DIFABEL.
            </h2>
          </motion.div>
        </motion.div>

        {/* Hero Bottom Row: Narrative Copy + Dual Pill CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.45, ease: easingWEFLASH }}
          className="pt-8 border-t border-[rgba(255,255,255,0.12)] grid grid-cols-1 lg:grid-cols-12 gap-6 items-end"
        >
          {/* Left Narrative Copy (6 Kolom) */}
          <div className="lg:col-span-6 text-left">
            <p className="text-sm sm:text-base text-[rgba(255,255,255,0.76)] leading-relaxed max-w-xl">
              Audit cepat keselamatan hunian bagi kelompok rentan saat gempa bumi. AI mendeteksi rintangan kasur dan teras, kode murni menghitung prioritas evakuasi secara deterministik tanpa risiko halusinasi.
            </p>
            <div className="flex items-center gap-3 mt-3 text-[11px] text-[#6a7678] font-mono">
              <span>✓ Kompresi Kamera &lt;150 KB</span>
              <span>•</span>
              <span>✓ Privasi Tanpa Rekam Medis</span>
              <span>•</span>
              <span>✓ Siap Offline</span>
            </div>
          </div>

          {/* Right Dual Pill CTAs (6 Kolom) */}
          <div className="lg:col-span-6 flex flex-wrap items-center justify-start lg:justify-end gap-3 sm:gap-4">
            {/* Primary Action Button */}
            <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
              <Link
                href="/sandbox"
                className="inline-flex items-center gap-2 bg-[#f56e0f] hover:bg-[#d95d07] text-white font-bold text-xs sm:text-sm px-6 py-3.5 rounded-full shadow-lg transition-all cursor-pointer min-h-[50px]"
              >
                <span>Mulai Cek Rumah Anda</span>
                <span className="text-base leading-none">→</span>
              </Link>
            </motion.div>

            {/* Secondary Action: Blitztour 20-Detik (Gaya weflash.studio conic button) */}
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="button"
              onClick={() => setTourOpen(true)}
              className="conic-border-glow inline-flex items-center gap-2 bg-[#101617] text-white border border-[rgba(255,255,255,0.24)] hover:border-[rgba(255,255,255,0.50)] font-semibold text-xs sm:text-sm px-5 py-3.5 rounded-full transition cursor-pointer min-h-[50px]"
            >
              <span className="text-[#3fb877]">▶</span>
              <span>Tur Cepat · 20 Detik</span>
            </motion.button>
          </div>
        </motion.div>
      </section>

      {/* =========================================================================
          3. TRUST TICKER MARQUEE (Gaya weflash.studio .section_reel)
          ========================================================================= */}
      <section className="bg-[#101617] border-y border-[rgba(255,255,255,0.12)] py-4 overflow-hidden select-none">
        <div className="animate-marquee flex items-center gap-8 whitespace-nowrap text-xs font-bold uppercase tracking-[0.14em] text-[#6a7678]">
          <span>STANDAR EVAKUASI BNPB</span>
          <span className="text-[#1a8750]">•</span>
          <span>AKSES KURSI RODA 90 CM (PEDOMAN PUPR)</span>
          <span className="text-[#1a8750]">•</span>
          <span>AI SENSOR CLOSED-VOCABULARY ZERO-HALLUCINATION</span>
          <span className="text-[#1a8750]">•</span>
          <span>PRIVASI BY DESIGN TANPA DATA MEDIS SENSITIF</span>
          <span className="text-[#1a8750]">•</span>
          <span>100% GRATIS UNTUK WARGA &amp; PENGURUS RT</span>
          <span className="text-[#1a8750]">•</span>
          <span>FORMULA TRIASE DETERMINISTIK S_PRIORITY</span>
          <span className="text-[#1a8750]">•</span>
          {/* Duplikasi untuk infinite marquee loop */}
          <span>STANDAR EVAKUASI BNPB</span>
          <span className="text-[#1a8750]">•</span>
          <span>AKSES KURSI RODA 90 CM (PEDOMAN PUPR)</span>
          <span className="text-[#1a8750]">•</span>
          <span>AI SENSOR CLOSED-VOCABULARY ZERO-HALLUCINATION</span>
          <span className="text-[#1a8750]">•</span>
          <span>PRIVASI BY DESIGN TANPA DATA MEDIS SENSITIF</span>
          <span className="text-[#1a8750]">•</span>
          <span>100% GRATIS UNTUK WARGA &amp; PENGURUS RT</span>
          <span className="text-[#1a8750]">•</span>
          <span>FORMULA TRIASE DETERMINISTIK S_PRIORITY</span>
        </div>
      </section>

      {/* =========================================================================
          4. STEPPED CURTAIN TRANSITION (Gaya weflash.studio .home_curtain)
          ========================================================================= */}
      <div className="relative w-full h-10 bg-[#0b0f10] overflow-hidden -my-1">
        <div className="w-full h-full bg-[#f1f0eb] curtain-step-1 transform origin-top-left" />
      </div>

      {/* =========================================================================
          5. EDITORIAL STATEMENT SECTION (Kanvas Terang #f1f0eb)
          ========================================================================= */}
      <section className="bg-[#f1f0eb] text-[#0b0f10] py-20 sm:py-32 px-4 sm:px-8">
        <div className="max-w-5xl mx-auto">
          {/* Micro-label */}
          <div className="flex items-center gap-2 mb-4">
            <span className="w-2 h-2 rounded-full bg-[#1a8750]" />
            <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#6a7678]">
              Prinsip Kemanusiaan &amp; Hak Evakuasi Setara
            </span>
          </div>

          {/* Statement Besar High-Contrast */}
          <div className="space-y-2">
            <h2 className="text-3xl sm:text-6xl font-extrabold tracking-[-0.03em] leading-[1.08] text-[#6a7678]">
              Bencana gempa datang tanpa aba-aba.
            </h2>
            <h2 className="text-3xl sm:text-6xl font-extrabold tracking-[-0.03em] leading-[1.08] text-[#0b0f10]">
              Tapi jalur aman lansia bisa disiapkan hari ini.
            </h2>
          </div>

          <div className="mt-8 pt-8 border-t border-[rgba(35,46,48,0.14)] grid grid-cols-1 md:grid-cols-12 gap-8 text-sm sm:text-base text-[#232e30]">
            <div className="md:col-span-7">
              <p className="leading-relaxed">
                Di permukiman padat penduduk, korban gempa dari kalangan lansia dan penyandang disabilitas kerap terperangkap bukan karena runtuhnya bangunan utama, melainkan akibat <strong>lemari tinggi yang tumbang menutupi pintu</strong> atau <strong>undakan teras depan tanpa papan landai (*ramp*)</strong>.
              </p>
            </div>
            <div className="md:col-span-5 flex flex-col justify-between">
              <p className="text-xs text-[#6a7678] leading-relaxed">
                KAWAL.AI menjembatani pengecekan mandiri di rumah dengan peta evakuasi prioritas pengurus RT dan tim tanggap darurat BPBD.
              </p>
              <div className="mt-4">
                <Link
                  href="/sandbox"
                  className="inline-flex items-center gap-1.5 font-bold text-xs text-[#1a8750] hover:underline"
                >
                  <span>Pelajari cara kerja sistem</span>
                  <span>→</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          6. EDITORIAL FOOTAGE SHOWCASE: DIFABEL, MASYARAKAT, & BENCANA
          ========================================================================= */}
      <section className="bg-[#f1f0eb] text-[#0b0f10] pb-24 px-4 sm:px-8 border-b border-[rgba(35,46,48,0.14)]">
        <div className="max-w-7xl mx-auto">
          <div className="mb-8 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#6a7678] block mb-1">
                Konteks Spasial Lapangan
              </span>
              <h3 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#0b0f10]">
                Tiga Realita Kedaruratan yang Diatasi KAWAL.AI
              </h3>
            </div>
            <span className="hidden sm:inline-block text-xs font-mono text-[#6a7678]">
              DOKUMENTASI EMPATIS
            </span>
          </div>

          {/* 3 Editorial Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Card 1: Bencana & Rintangan Spasial */}
            <motion.div
              whileHover={{ y: -5 }}
              transition={{ duration: 0.35, ease: easingWEFLASH }}
              className="bg-[#ffffff] border border-[rgba(35,46,48,0.14)] rounded-2xl overflow-hidden shadow-sm flex flex-col"
            >
              <div className="relative h-56 overflow-hidden bg-slate-900">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="https://images.unsplash.com/photo-1547683905-f686c993aae5?auto=format&fit=crop&w=800&q=80"
                  alt="Kondisi jalan retak dan bahaya runtuhan pasca gempa"
                  className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
                />
                <span className="absolute top-3 left-3 bg-[#dc2626] text-white text-[10px] font-black uppercase px-2 py-0.5 rounded-sm shadow">
                  RISIKO SPASIAL
                </span>
                <span className="absolute bottom-2 right-2 bg-black/60 text-white text-[9px] px-2 py-0.5 rounded font-mono">
                  Zona Teras &amp; Gang
                </span>
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <h4 className="text-base font-bold text-[#0b0f10] mb-2">
                    Rintangan Jalur Darurat Pasca Gempa
                  </h4>
                  <p className="text-xs text-[#6a7678] leading-relaxed">
                    Retakan tanah, got terbuka tanpa penutup, dan puing di lorong sempit melumpuhkan laju kursi roda saat kepanikan evakuasi terjadi.
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-[rgba(35,46,48,0.08)] flex items-center justify-between text-[11px] font-mono text-[#1a8750] font-bold">
                  <span>Sensor: HAZ_OUT_OPEN_DRAINAGE</span>
                  <span>Bobot 30</span>
                </div>
              </div>
            </motion.div>

            {/* Card 2: Difabel & Lansia yang Memerlukan Kawalan */}
            <motion.div
              whileHover={{ y: -5 }}
              transition={{ duration: 0.35, ease: easingWEFLASH }}
              className="bg-[#ffffff] border border-[rgba(35,46,48,0.14)] rounded-2xl overflow-hidden shadow-sm flex flex-col"
            >
              <div className="relative h-56 overflow-hidden bg-slate-900">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?auto=format&fit=crop&w=800&q=80"
                  alt="Dukungan dan pendampingan lansia serta penyandang disabilitas"
                  className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
                />
                <span className="absolute top-3 left-3 bg-[#1a8750] text-white text-[10px] font-black uppercase px-2 py-0.5 rounded-sm shadow">
                  KELOMPOK RENTAN
                </span>
                <span className="absolute bottom-2 right-2 bg-black/60 text-white text-[9px] px-2 py-0.5 rounded font-mono">
                  Zona Kamar Tidur
                </span>
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <h4 className="text-base font-bold text-[#0b0f10] mb-2">
                    Keterbatasan Mobilitas Mandiri
                  </h4>
                  <p className="text-xs text-[#6a7678] leading-relaxed">
                    Pengguna kursi roda permanen dan lansia bertongkat memerlukan ruang gerak minimal 90 cm di samping kasur untuk transfer cepat tanpa cedera.
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-[rgba(35,46,48,0.08)] flex items-center justify-between text-[11px] font-mono text-[#1a8750] font-bold">
                  <span>Kerentanan: V_PROFILE</span>
                  <span>Bobot 45%</span>
                </div>
              </div>
            </motion.div>

            {/* Card 3: Solidaritas Relawan & Warga RT */}
            <motion.div
              whileHover={{ y: -5 }}
              transition={{ duration: 0.35, ease: easingWEFLASH }}
              className="bg-[#ffffff] border border-[rgba(35,46,48,0.14)] rounded-2xl overflow-hidden shadow-sm flex flex-col"
            >
              <div className="relative h-56 overflow-hidden bg-slate-900">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=800&q=80"
                  alt="Gotong royong warga masyarakat dalam mitigasi bencana"
                  className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
                />
                <span className="absolute top-3 left-3 bg-[#f56e0f] text-white text-[10px] font-black uppercase px-2 py-0.5 rounded-sm shadow">
                  GOTONG ROYONG RT
                </span>
                <span className="absolute bottom-2 right-2 bg-black/60 text-white text-[9px] px-2 py-0.5 rounded font-mono">
                  Sistem Triase Warga
                </span>
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <h4 className="text-base font-bold text-[#0b0f10] mb-2">
                    Peta Evakuasi Komunitas Lingkungan
                  </h4>
                  <p className="text-xs text-[#6a7678] leading-relaxed">
                    Ketua RT dan relawan pemuda mengetahui persis rumah mana yang butuh 2 orang untuk mengangkat kursi roda, menjaga martabat tanpa membocorkan data medis.
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-[rgba(35,46,48,0.08)] flex items-center justify-between text-[11px] font-mono text-[#1a8750] font-bold">
                  <span>Output: Dispatch Note RT</span>
                  <span>Aman Privasi</span>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          7. BENTO GRID: KAWAL ECOSYSTEM (Gaya weflash.studio /webdesign)
          ========================================================================= */}
      <section className="bg-[#0b0f10] text-[#f3f4f1] py-20 sm:py-28 px-4 sm:px-8 border-t border-[rgba(255,255,255,0.12)]">
        <div className="max-w-7xl mx-auto">
          {/* Section Header */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#3fb877] block mb-2">
                Arsitektur Zero-Hallucination
              </span>
              <h3 className="text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-[#f3f4f1]">
                Empat Pilar Kesiapsiagaan Inklusif.
              </h3>
            </div>
            <Link
              href="/sandbox"
              className="inline-flex items-center gap-2 bg-[#192124] hover:bg-[#26312f] text-white border border-[rgba(255,255,255,0.16)] text-xs font-bold px-4 py-2.5 rounded-full transition"
            >
              <span>Uji Coba Langsung di Sandbox</span>
              <span>↗</span>
            </Link>
          </div>

          {/* Interactive Ecosystem Tab Switcher */}
          <div className="flex flex-wrap gap-2 mb-8 border-b border-[rgba(255,255,255,0.12)] pb-4">
            {[
              { id: "WARGA", label: "01. Sensor Dual-Zone (Warga)" },
              { id: "HITL", label: "02. Human-in-the-Loop" },
              { id: "ENGINE", label: "03. Hakim Deterministik" },
              { id: "RT_BPBD", label: "04. Dashboard RT & BPBD" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
                  activeTab === tab.id
                    ? "bg-[#ffffff] text-[#0b0f10] shadow-sm"
                    : "bg-[#101617] text-[#6a7678] hover:text-[#f3f4f1] border border-[rgba(255,255,255,0.1)]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Bento Box Showcase with Framer Motion AnimatePresence */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.35, ease: easingWEFLASH }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
            >
              {/* Box Kiri: Penjelasan Detail (7 Kolom) */}
              <div className="lg:col-span-7 bg-[#101617] border border-[rgba(255,255,255,0.12)] rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-mono text-[#3fb877] uppercase font-bold tracking-wider">
                    KOMPONEN {activeTab}
                  </span>
                  <h4 className="text-xl sm:text-2xl font-bold text-white mt-2 mb-4">
                    {activeTab === "WARGA" && "Sensor Visual Kamera HP: Dual-Zone Spatial Audit"}
                    {activeTab === "HITL" && "Konfirmasi Warga (Human-in-the-Loop Anti-Salah Paham)"}
                    {activeTab === "ENGINE" && "Kode Sebagai Hakim: Rumus Triase Tanpa Halusinasi"}
                    {activeTab === "RT_BPBD" && "Distribusi Logistik CSR & Respons Kedaruratan RT"}
                  </h4>
                  <p className="text-sm text-[rgba(255,255,255,0.7)] leading-relaxed mb-6">
                    {activeTab === "WARGA" &&
                      "Warga cukup memotret 2 area vital: Kamar Tidur (Zona 1) dan Teras/Gang (Zona 2). Menggunakan HTML5 Canvas, gambar otomatis terkompresi <150 KB sebelum dikirim ke AI, hemat kuota dan cepat di jaringan darurat."}
                    {activeTab === "HITL" &&
                      "Hasil sensor AI tidak langsung dikunci. Warga disajikan daftar temuan dengan checkbox besar yang mudah dicentang/uncheck. Jika ada bayangan yang salah dikira rintangan, warga memegang kendali penuh mengoreksinya."}
                    {activeTab === "ENGINE" &&
                      "AI dilarang menghitung angka risiko. Skor prioritas S_priority = 0.45(V_profile) + 0.35(H_room) + 0.20(C_deficit) 100% dihitung oleh kode TypeScript murni berdasarkan bobot resmi BNPB dan PUPR."}
                    {activeTab === "RT_BPBD" &&
                      "Pengurus RT menerima daftar urutan rumah prioritas merah/kuning beserta Public Dispatch Note yang ramah privasi (misal: 'Butuh 2 relawan & papan ramp'). BPBD/CSR dapat langsung menyalurkan bantuan barang."}
                  </p>
                </div>

                {/* 3 Fitur Utama Terstruktur */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-6 border-t border-[rgba(255,255,255,0.08)]">
                  <div className="bg-[#192124] p-3 rounded-xl border border-[rgba(255,255,255,0.06)]">
                    <span className="text-base block mb-1">⚡</span>
                    <strong className="text-xs text-white block">Resiliensi Tinggi</strong>
                    <span className="text-[10px] text-slate-400">Fallback chain jika API down</span>
                  </div>
                  <div className="bg-[#192124] p-3 rounded-xl border border-[rgba(255,255,255,0.06)]">
                    <span className="text-base block mb-1">🛡️</span>
                    <strong className="text-xs text-white block">Katalog Tertutup</strong>
                    <span className="text-[10px] text-slate-400">16 kode standar BNPB</span>
                  </div>
                  <div className="bg-[#192124] p-3 rounded-xl border border-[rgba(255,255,255,0.06)]">
                    <span className="text-base block mb-1">📉</span>
                    <strong className="text-xs text-white block">Before-After</strong>
                    <span className="text-[10px] text-slate-400">Skor turun saat dirapikan</span>
                  </div>
                </div>
              </div>

              {/* Box Kanan: Simulasi Interaktif Card (5 Kolom) */}
              <div className="lg:col-span-5 bg-[#192124] border border-[rgba(255,255,255,0.12)] rounded-2xl p-6 flex flex-col justify-between">
                <div className="flex items-center justify-between border-b border-[rgba(255,255,255,0.1)] pb-3">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#1a8750]" />
                    Simulasi Kartu Audit
                  </span>
                  <span className="bg-[#1a8750] text-white text-[9px] font-black uppercase px-2 py-0.5 rounded-sm">
                    TERKAWAL.
                  </span>
                </div>

                {/* Tampilan Visual Kartu Status */}
                <div className="my-5 bg-[#101617] rounded-xl p-4 border border-[rgba(255,255,255,0.08)]">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="text-slate-400">Penghuni:</span>
                    <span className="text-white font-bold">Lansia Kursi Roda (72 th)</span>
                  </div>
                  <div className="flex items-center justify-between text-xs mb-3">
                    <span className="text-slate-400">Status Bahaya Ruang:</span>
                    <span className="text-[#ff7a6b] font-bold">Undakan Teras 20 cm</span>
                  </div>
                  {/* Visual Skor Meter */}
                  <div className="bg-[#0b0f10] p-3 rounded-lg border border-[rgba(255,255,255,0.06)] text-center">
                    <span className="text-[10px] text-slate-400 block uppercase font-mono">
                      SKOR PRIORITAS AWAL
                    </span>
                    <span className="text-3xl font-black text-[#dc2626] font-mono">75.5</span>
                    <span className="text-[10px] text-red-400 block font-semibold">
                      Prioritas Kritis (Evakuasi Utama)
                    </span>
                  </div>
                </div>

                <div className="pt-2">
                  <Link
                    href="/sandbox"
                    className="w-full text-center py-2.5 rounded-xl bg-white text-[#0b0f10] hover:bg-slate-200 text-xs font-bold block transition"
                  >
                    Coba Simulator Selengkapnya →
                  </Link>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* =========================================================================
          8. PROCESS ACCORDION (Gaya weflash.studio /webflow-agentur)
          ========================================================================= */}
      <section className="bg-[#f1f0eb] text-[#0b0f10] py-20 sm:py-28 px-4 sm:px-8 border-t border-[rgba(35,46,48,0.14)]">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#6a7678] block mb-2">
              Alur Penggunaan Mudah &amp; Cepat
            </span>
            <h3 className="text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-[#0b0f10]">
              Tiga Langkah Mandiri Lindungi Keluarga.
            </h3>
          </div>

          <div className="space-y-4">
            {[
              {
                step: 1,
                number: "01",
                title: "Ambil Foto Kamar & Teras Rumah",
                content:
                  "Gunakan kamera ponsel Anda untuk memotret kamar tidur dan teras/gang depan. Tidak perlu resolusi tinggi, sistem secara otomatis mengecilkan ukuran gambar ke <150 KB untuk menghemat kuota.",
              },
              {
                step: 2,
                number: "02",
                title: "Periksa Ulang Temuan Sensor (Human-in-the-Loop)",
                content:
                  "AI mengidentifikasi potensi bahaya spesifik (misal: lemari tanpa angkur dinding atau kasur di lantai). Warga cukup melihat daftar centang dan menghapus centang jika AI keliru.",
              },
              {
                step: 3,
                number: "03",
                title: "Terapkan Panduan Resmi & Pantau Penurunan Skor",
                content:
                  "Dapatkan rekomendasi SOP resmi BNPB (misal: pasang siku L-bracket atau siapkan papan ramp). Tekan tombol 'Tandai Sudah Diperbaiki' untuk langsung menurunkan skor risiko rumah secara real-time.",
              },
            ].map((item) => {
              const isOpen = expandedAccordion === item.step;
              return (
                <div
                  key={item.step}
                  className="bg-[#ffffff] border border-[rgba(35,46,48,0.14)] rounded-2xl overflow-hidden transition-all duration-300"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedAccordion(isOpen ? null : item.step)}
                    className="w-full p-6 text-left flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <div className="flex items-center gap-4">
                      <span className="font-mono text-sm font-bold text-[#1a8750]">
                        {item.number}
                      </span>
                      <h4 className="text-base sm:text-lg font-bold text-[#0b0f10]">
                        {item.title}
                      </h4>
                    </div>
                    <motion.div
                      animate={{ rotate: isOpen ? 45 : 0 }}
                      transition={{ duration: 0.25 }}
                      className="w-8 h-8 rounded-full border border-[rgba(35,46,48,0.2)] flex items-center justify-center font-bold text-sm text-[#0b0f10]"
                    >
                      +
                    </motion.div>
                  </button>

                  <AnimatePresence>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease: easingWEFLASH }}
                        className="overflow-hidden"
                      >
                        <div className="px-6 pb-6 pt-1 text-sm text-[#6a7678] leading-relaxed border-t border-[rgba(35,46,48,0.08)]">
                          {item.content}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =========================================================================
          9. PRE-FOOTER CTA & GIANT FULL-BLEED WORDMARK (Gaya weflash.studio)
          ========================================================================= */}
      <footer className="bg-[#0b0f10] text-[#f3f4f1] pt-20 sm:pt-28 pb-8 px-4 sm:px-8 border-t border-[rgba(255,255,255,0.12)]">
        <div className="max-w-7xl mx-auto">
          {/* Pre-Footer Action Box */}
          <div className="bg-[#101617] border border-[rgba(255,255,255,0.12)] rounded-3xl p-8 sm:p-14 text-center mb-16 relative overflow-hidden">
            <div className="max-w-2xl mx-auto relative z-10">
              <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#3fb877] block mb-3">
                Siap Melindungi Keluarga Anda?
              </span>
              <h3 className="text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-[#f3f4f1] mb-6">
                Mulai Audit Spasial Rumah Sekarang.
              </h3>
              <p className="text-sm text-[rgba(255,255,255,0.7)] mb-8 leading-relaxed">
                Gratis, tanpa perlu registrasi akun berbelit, dan dapat langsung dioperasikan oleh siapapun dalam 2 menit.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-4">
                <Link
                  href="/sandbox"
                  className="bg-[#f56e0f] hover:bg-[#d95d07] text-white font-bold text-sm px-8 py-4 rounded-full shadow-lg active:scale-95 transition cursor-pointer min-h-[48px]"
                >
                  Buka Aplikasi Warga (Gratis) →
                </Link>
                <button
                  type="button"
                  onClick={() => setPwaModalOpen(true)}
                  className="bg-[#192124] hover:bg-[#26312f] text-white border border-[rgba(255,255,255,0.2)] font-semibold text-sm px-6 py-4 rounded-full active:scale-95 transition cursor-pointer min-h-[48px]"
                >
                  📱 Pasang di Layar HP
                </button>
              </div>
            </div>
          </div>

          {/* 4 Kolom Navigasi Footer */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 py-10 border-t border-[rgba(255,255,255,0.12)] text-xs text-[rgba(255,255,255,0.6)]">
            <div>
              <span className="font-bold uppercase tracking-[0.14em] text-[#f3f4f1] block mb-3">
                PLATFORM
              </span>
              <ul className="space-y-2">
                <li><Link href="/sandbox" className="hover:text-white transition">Mode Warga</Link></li>
                <li><Link href="/sandbox" className="hover:text-white transition">Dashboard Admin RT</Link></li>
                <li><Link href="/sandbox" className="hover:text-white transition">Dashboard BPBD / CSR</Link></li>
                <li><Link href="/sandbox" className="hover:text-white transition">Sensor Dual-Zone</Link></li>
              </ul>
            </div>
            <div>
              <span className="font-bold uppercase tracking-[0.14em] text-[#f3f4f1] block mb-3">
                STANDAR RESMI
              </span>
              <ul className="space-y-2">
                <li><span className="hover:text-white">Pedoman Evakuasi BNPB</span></li>
                <li><span className="hover:text-white">Akses Disabilitas PUPR</span></li>
                <li><span className="hover:text-white">Formula Triase S_priority</span></li>
                <li><span className="hover:text-white">Katalog 16 Bahaya Tertutup</span></li>
              </ul>
            </div>
            <div>
              <span className="font-bold uppercase tracking-[0.14em] text-[#f3f4f1] block mb-3">
                KOMPETISI
              </span>
              <ul className="space-y-2">
                <li><span className="hover:text-white">Arkavidia 11.0 (Hackvidia)</span></li>
                <li><span className="hover:text-white">Institut Teknologi Bandung</span></li>
                <li><span className="hover:text-white">AI for Inclusive Access</span></li>
                <li><span className="hover:text-white">Zero-Hallucination Decision</span></li>
              </ul>
            </div>
            <div>
              <span className="font-bold uppercase tracking-[0.14em] text-[#f3f4f1] block mb-3">
                AKSESIBILITAS
              </span>
              <ul className="space-y-2">
                <li><span className="hover:text-white">Standar WCAG 2.1 AA</span></li>
                <li><span className="hover:text-white">Kontras Tinggi (13.5:1)</span></li>
                <li><span className="hover:text-white">Touch Targets &ge; 48px</span></li>
                <li><span className="hover:text-white">Ramah Lansia &amp; Difabel</span></li>
              </ul>
            </div>
          </div>

          {/* GIANT FULL-BLEED WORDMARK: KAWAL.AI (Signature weflash.studio Footer) */}
          <div className="pt-10 pb-4 border-t border-[rgba(255,255,255,0.08)] select-none text-center">
            <span className="block text-[10vw] font-black tracking-tighter leading-none text-[#192124] hover:text-[#f3f4f1] transition-colors duration-500">
              KAWAL.AI
            </span>
          </div>

          {/* Baris Paling Bawah */}
          <div className="flex flex-col sm:flex-row items-center justify-between text-[11px] text-[#6a7678] pt-4 border-t border-[rgba(255,255,255,0.06)] gap-2">
            <span>&copy; 2026 KAWAL.AI — Hak Cipta Dilindungi Undang-Undang.</span>
            <div className="flex items-center gap-4">
              <span>Privasi Tanpa Data Medis</span>
              <span>•</span>
              <span>Standar Mitigasi Inklusif</span>
            </div>
          </div>
        </div>
      </footer>

      {/* =========================================================================
          10. MODAL: TUR CEPAT 20 DETIK (BLITZTOUR DEMO)
          ========================================================================= */}
      <AnimatePresence>
        {tourOpen && (
          <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ duration: 0.3, ease: easingWEFLASH }}
              className="w-full max-w-lg bg-[#101617] border border-[rgba(255,255,255,0.18)] rounded-2xl overflow-hidden shadow-2xl flex flex-col"
            >
              <div className="p-4 bg-[#192124] border-b border-[rgba(255,255,255,0.1)] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm">▶</span>
                  <span className="text-xs font-bold uppercase tracking-wider text-white">
                    Tur Cepat 20 Detik · KAWAL.AI
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setTourOpen(false)}
                  className="w-7 h-7 rounded-full bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center text-xs cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="p-6">
                {tourStep === 1 && (
                  <div className="space-y-4">
                    <div className="w-10 h-10 rounded-xl bg-[#1a8750] flex items-center justify-center text-white text-lg font-bold">
                      1
                    </div>
                    <h4 className="text-lg font-bold text-white">
                      Foto Kamar Tidur &amp; Jalan Teras
                    </h4>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Warga mengambil foto ruangan dengan ponsel. HTML5 Canvas langsung mengompresi gambar di browser menjadi &lt;150 KB untuk menjamin audit tetap bisa berjalan di jaringan darurat.
                    </p>
                    <div className="p-3 bg-[#0b0f10] rounded-xl border border-[rgba(255,255,255,0.08)] flex items-center gap-3">
                      <span className="text-2xl">📸</span>
                      <div className="text-[11px] text-slate-300">
                        <strong>AI Sensor:</strong> Hanya mengekstrak kode katalog tertutup BNPB tanpa mengarang skor.
                      </div>
                    </div>
                  </div>
                )}

                {tourStep === 2 && (
                  <div className="space-y-4">
                    <div className="w-10 h-10 rounded-xl bg-[#f56e0f] flex items-center justify-center text-white text-lg font-bold">
                      2
                    </div>
                    <h4 className="text-lg font-bold text-white">
                      Keluarga Memegang Kendali (Human-in-the-Loop)
                    </h4>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Sebelum skor dikunci, warga memeriksa hasil deteksi di layar konfirmasi. Warga bisa menghapus centang jika ada benda yang tidak berbahaya. AI tidak pernah memutuskan secara sepihak.
                    </p>
                    <div className="p-3 bg-[#0b0f10] rounded-xl border border-[rgba(255,255,255,0.08)] flex items-center gap-3">
                      <span className="text-2xl">☑️</span>
                      <div className="text-[11px] text-slate-300">
                        <strong>Zero-Hallucination:</strong> Mencegah salah diagnosis spasial sebelum tim relawan bergerak.
                      </div>
                    </div>
                  </div>
                )}

                {tourStep === 3 && (
                  <div className="space-y-4">
                    <div className="w-10 h-10 rounded-xl bg-[#3fb877] flex items-center justify-center text-white text-lg font-bold">
                      3
                    </div>
                    <h4 className="text-lg font-bold text-white">
                      Skor Turun Seketika Saat Dirapikan
                    </h4>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Setiap bahaya yang diperbaiki (misal: lemari dipasangi siku L-bracket) langsung menurunkan skor prioritas secara terukur dan memperbarui dasbor tanggap bencana lingkungan RT.
                    </p>
                    <div className="p-3 bg-[#0b0f10] rounded-xl border border-[rgba(255,255,255,0.08)] flex items-center gap-3">
                      <span className="text-2xl">📉</span>
                      <div className="text-[11px] text-slate-300">
                        <strong>Dampak Nyata:</strong> Memberikan apresiasi instan bagi warga yang siaga sebelum gempa.
                      </div>
                    </div>
                  </div>
                )}

                {/* Step Navigation Controls */}
                <div className="mt-6 pt-4 border-t border-[rgba(255,255,255,0.1)] flex items-center justify-between">
                  <div className="flex gap-1.5">
                    {[1, 2, 3].map((step) => (
                      <span
                        key={step}
                        className={`w-6 h-1 rounded-full ${
                          tourStep === step ? "bg-[#1a8750]" : "bg-slate-700"
                        }`}
                      />
                    ))}
                  </div>

                  <div className="flex gap-2">
                    {tourStep > 1 && (
                      <button
                        type="button"
                        onClick={() => setTourStep(tourStep - 1)}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs font-semibold hover:bg-slate-700 transition cursor-pointer"
                      >
                        Sebelumnya
                      </button>
                    )}
                    {tourStep < 3 ? (
                      <button
                        type="button"
                        onClick={() => setTourStep(tourStep + 1)}
                        className="px-4 py-1.5 rounded-lg bg-[#1a8750] text-white text-xs font-bold hover:bg-[#146b40] transition cursor-pointer"
                      >
                        Lanjut →
                      </button>
                    ) : (
                      <Link
                        href="/sandbox"
                        onClick={() => setTourOpen(false)}
                        className="px-4 py-1.5 rounded-lg bg-[#f56e0f] text-white text-xs font-bold hover:bg-[#d95d07] transition cursor-pointer"
                      >
                        Buka Prototipe Sekarang →
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* =========================================================================
          11. MODAL: PANDUAN INSTALASI PWA RAMAH ORANG TUA
          ========================================================================= */}
      <AnimatePresence>
        {pwaModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ duration: 0.3, ease: easingWEFLASH }}
              className="w-full max-w-md bg-[#ffffff] text-[#0b0f10] rounded-2xl p-6 shadow-2xl relative"
            >
              <button
                type="button"
                onClick={() => setPwaModalOpen(false)}
                className="absolute top-4 right-4 w-7 h-7 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-700 flex items-center justify-center text-xs cursor-pointer"
              >
                ✕
              </button>

              <div className="text-center mb-6">
                <span className="text-3xl block mb-2">📱</span>
                <h4 className="text-lg font-bold text-[#0b0f10]">
                  Pasang KAWAL.AI di Ponsel Anda
                </h4>
                <p className="text-xs text-[#6a7678] mt-1">
                  Tanpa perlu unduh dari Play Store · Ukuran ringan (&lt;2 MB) · Tetap bisa dibuka saat offline
                </p>
              </div>

              <div className="space-y-4 text-xs text-[#232e30]">
                {/* Android Guide */}
                <div className="p-3 bg-[#f1f0eb] rounded-xl border border-[rgba(35,46,48,0.12)]">
                  <strong className="block text-sm font-bold text-[#0b0f10] mb-1">
                    Untuk Pengguna Android (Chrome / Edge):
                  </strong>
                  <p>1. Tekan menu titik tiga (⋮) di pojok kanan atas browser.</p>
                  <p>2. Pilih menu <strong>&apos;Tambahkan ke Layar Utama&apos;</strong> atau <strong>&apos;Instal Aplikasi&apos;</strong>.</p>
                </div>

                {/* iOS Guide */}
                <div className="p-3 bg-[#f1f0eb] rounded-xl border border-[rgba(35,46,48,0.12)]">
                  <strong className="block text-sm font-bold text-[#0b0f10] mb-1">
                    Untuk Pengguna iPhone (Safari):
                  </strong>
                  <p>1. Tekan tombol <strong>Bagikan (Share)</strong> ikon kotak berpanah ke atas di bilah bawah.</p>
                  <p>2. Geser ke bawah, lalu tekan <strong>&apos;Tambah ke Layar Utama&apos; (Add to Home Screen)</strong>.</p>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-200 text-center">
                <Link
                  href="/sandbox"
                  onClick={() => setPwaModalOpen(false)}
                  className="w-full inline-block py-3 rounded-xl bg-[#f56e0f] hover:bg-[#d95d07] text-white font-bold text-xs transition cursor-pointer"
                >
                  Lanjut Gunakan di Browser Sekarang →
                </Link>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
