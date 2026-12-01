// components/landing/Hero.tsx
"use client";

import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ShieldCheck,
  BedDouble,
  TrendingDown,
  Users,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { CTAButtons } from "./CTAButtons";

/**
 * Helper Screen-Reader Safe Split Kinetic Text:
 * Membungkus setiap kata dalam mask overflow-hidden dengan class .hero-split-word
 * dan atribut aria-hidden="true" agar pembaca layar hanya membaca aria-label utuh di <h1>.
 */
function KineticSplitWords({
  words,
  highlightIndices = [],
}: {
  words: string[];
  highlightIndices?: number[];
}) {
  return (
    <>
      {words.map((word, idx) => {
        const isHighlighted = highlightIndices.includes(idx);
        return (
          <span
            key={`${word}-${idx}`}
            aria-hidden="true"
            className="inline-block overflow-hidden align-bottom pb-[0.06em] -mb-[0.06em] mr-[0.22em]"
          >
            <span
              aria-hidden="true"
              className={`hero-split-word inline-block will-change-transform ${
                isHighlighted ? "text-[#B91C1C]" : "text-[#111827]"
              }`}
            >
              {word}
            </span>
          </span>
        );
      })}
    </>
  );
}

export function Hero() {
  const heroRef = useRef<HTMLElement>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);

    const mm = gsap.matchMedia();

    mm.add(
      {
        canAnimate: "(prefers-reduced-motion: no-preference)",
        reduced: "(prefers-reduced-motion: reduce)",
      },
      (context) => {
        const { canAnimate } = context.conditions as {
          canAnimate: boolean;
          reduced: boolean;
        };

        if (!canAnimate) {
          // Pastikan semua elemen tampil penuh tanpa geseran saat prefers-reduced-motion aktif
          gsap.set(
            [
              ".hero-trust-badge",
              ".hero-split-word",
              ".hero-subheadline",
              ".hero-cta-wrap",
              ".hero-preview-card",
            ],
            {
              opacity: 1,
              y: 0,
              yPercent: 0,
               clearProps: "transform",
            }
          );
          return;
        }

        const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

        // 1. Trust Badge Entrance
        tl.fromTo(
          ".hero-trust-badge",
          { opacity: 0, y: 18 },
          { opacity: 1, y: 0, duration: 0.6 }
        );

        // 2. Masked Split Kinetic Headline (yPercent: 110 -> 0)
        tl.fromTo(
          ".hero-split-word",
          { yPercent: 110 },
          {
            yPercent: 0,
            duration: 0.78,
            stagger: 0.045,
          },
          "-=0.35"
        );

        // 3. Subheadline & Dual CTA Entrance
        tl.fromTo(
          [".hero-subheadline", ".hero-cta-wrap"],
          { opacity: 0, y: 24 },
          {
            opacity: 1,
            y: 0,
            duration: 0.65,
            stagger: 0.12,
          },
          "-=0.4"
        );

        // 4. Bottom Preview Cards (Entrance + ScrollTrigger reinforcement)
        tl.fromTo(
          ".hero-preview-card",
          { opacity: 0, y: 36 },
          {
            opacity: 1,
            y: 0,
            duration: 0.7,
            stagger: 0.12,
          },
          "-=0.3"
        );
      },
      heroRef
    );

    return () => mm.revert();
  }, []);

  return (
    <section
      ref={heroRef}
      id="main-content"
      aria-labelledby="hero-kinetic-heading"
      className="relative min-h-screen flex flex-col justify-between pt-28 sm:pt-32 pb-12 sm:pb-16 px-5 sm:px-8 lg:px-12 max-w-[1380px] mx-auto w-full"
    >
      {/* Bagian Atas & Tengah Hero: Trust Badge + Split Kinetic Headline + Subheadline + 2 CTA */}
      <div className="my-auto py-4 sm:py-8">
        {/* Trust Badge di atas Headline */}
        <div className="hero-trust-badge inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-white border-2 border-[#111827] shadow-sm mb-6">
          <ShieldCheck
            className="w-5 h-5 text-[#B91C1C] flex-shrink-0"
            aria-hidden="true"
          />
          <span className="text-[16px] sm:text-[18px] font-bold tracking-tight text-[#111827]">
            Standar Audit BNPB &amp; PUPR • Zero-Hallucination AI
          </span>
        </div>

        {/* Split Kinetic Headline (Screen-Reader Safe: aria-label utuh di h1, aria-hidden di span) */}
        <h1
          id="hero-kinetic-heading"
          aria-label="Kawal Evakuasi Lansia dan Disabilitas Sebelum Detik Gempa Tiba."
          className="font-black tracking-[-0.035em] leading-[1.02] text-[#111827] text-[clamp(2.4rem,6.4vw,5.75rem)] max-w-6xl"
        >
          <KineticSplitWords
            words={[
              "KAWAL",
              "EVAKUASI",
              "LANSIA",
              "&",
              "DISABILITAS",
              "SEBELUM",
              "DETIK",
              "GEMPA",
              "TIBA.",
            ]}
            highlightIndices={[2, 3, 4]}
          />
        </h1>

        {/* Grid Subheadline & 2 Tombol CTA Tegas */}
        <div className="mt-8 pt-7 border-t-2 border-[#111827]/15 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          {/* Subheadline (Ukuran dasar >= 18px-20px, Kontras >= 16:1) */}
          <div className="hero-subheadline lg:col-span-6">
            <p className="text-[18px] sm:text-[20px] text-[#111827] leading-[1.65] font-semibold">
              SIKAWAL — Sistem Kesiapsiagaan Warga Rentan &amp; Evakuasi Lokal.
            </p>
            <p className="text-[18px] text-[#374151] leading-[1.65] mt-1 font-medium">
              Mendeteksi rintangan kamar tidur dan jalur kursi roda secara
              akurat, diverifikasi langsung oleh keluarga, serta terhubung ke
              peta jalan Pengurus RT &amp; Kelurahan tanpa mengekspos rekam medis.
            </p>
          </div>

          {/* Dual CTA Tegas */}
          <div className="hero-cta-wrap lg:col-span-6 flex justify-start lg:justify-end">
            <CTAButtons primaryHref="/sandbox" secondaryHref="/login" />
          </div>
        </div>
      </div>

      {/* Bottom Preview Hero: 3 Kartu Pratinjau Visual di Bawah Hero */}
      <div
        aria-label="Ringkasan visual kapabilitas utama SIKAWAL"
        className="mt-10 sm:mt-12 pt-8 border-t-2 border-[#111827] grid grid-cols-1 md:grid-cols-3 gap-6"
      >
        {/* Kartu 1: Ringkasan Visual Zona 1 Kamar Tidur & Jalur Teras */}
        <article className="hero-preview-card p-6 rounded-2xl border-2 border-[#111827] bg-white shadow-sm flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#FEF2F2] border border-[#B91C1C]/40 text-[#B91C1C] text-sm font-black uppercase">
              <BedDouble className="w-4 h-4" aria-hidden="true" />
              <span>Zona 1: Kamar Tidur</span>
            </span>
            <span className="font-mono text-sm font-bold text-[#111827] bg-[#FAF9F6] px-2.5 py-1 rounded border border-[#111827]/20">
              AI Sensor BNPB
            </span>
          </div>

          <div>
            <h2 className="text-xl font-black text-[#111827]">
              Deteksi Rintangan Spasial &amp; Akses Kursi Roda
            </h2>
            <p className="text-[18px] text-[#374151] mt-1.5 leading-relaxed">
              Mendeteksi lemari tinggi tanpa pengait dinding, kasur di bawah
              kaca jendela, serta pintu/teras sempit{" "}
              <strong className="text-[#111827]">&lt; 90 cm</strong> (Standar
              PUPR).
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#111827]/15 flex items-center justify-between text-base font-bold text-[#111827]">
            <span className="flex items-center gap-2 text-[#B91C1C]">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              <span>2 Bahaya Terdeteksi</span>
            </span>
            <span className="font-mono text-sm">Kompresi &lt; 150 KB</span>
          </div>
        </article>

        {/* Kartu 2: Skor Before-After Deterministik (S = 0.45V + 0.35H + 0.20C) */}
        <article className="hero-preview-card p-6 rounded-2xl border-2 border-[#111827] bg-white shadow-sm flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#ECFDF5] border border-[#166534]/40 text-[#166534] text-sm font-black uppercase">
              <TrendingDown className="w-4 h-4" aria-hidden="true" />
              <span>Skor Before-After</span>
            </span>
            <span className="font-mono text-sm font-black text-[#111827] bg-[#FAF9F6] px-2.5 py-1 rounded border border-[#111827]/20">
              S = 0.45V + 0.35H + 0.20C
            </span>
          </div>

          <div>
            <h2 className="text-xl font-black text-[#111827]">
              Kalkulasi Deterministik &amp; Verifikasi Keluarga
            </h2>
            <p className="text-[18px] text-[#374151] mt-1.5 leading-relaxed">
              AI tidak mengarang skor. Begitu keluarga merapikan rintangan
              kamar, skor prioritas risiko langsung turun terukur:
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#111827]/15 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold uppercase text-[#374151] block">
                Sebelum
              </span>
              <span className="text-2xl font-black text-[#B91C1C]">
                84 / 100
              </span>
            </div>
            <span
              className="text-2xl font-black text-[#111827]"
              aria-hidden="true"
            >
              →
            </span>
            <div className="text-right">
              <span className="text-xs font-bold uppercase text-[#166534] block">
                Sesudah Dirapikan
              </span>
              <span className="text-2xl font-black text-[#166534] flex items-center gap-1.5">
                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                <span>32 (Aman)</span>
              </span>
            </div>
          </div>
        </article>

        {/* Kartu 3: Kartu Instruksi Relawan (Wajib 2 Relawan + 1 Kursi Roda) */}
        <article className="hero-preview-card p-6 rounded-2xl border-2 border-[#111827] bg-[#111827] text-[#FAF9F6] shadow-md flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#B91C1C] text-white text-sm font-black uppercase">
              <Users className="w-4 h-4" aria-hidden="true" />
              <span>Instruksi Relawan RT</span>
            </span>
            <span className="font-mono text-xs font-bold text-[#FAF9F6]/85 border border-white/25 px-2.5 py-1 rounded">
              Privacy-by-Design
            </span>
          </div>

          <div>
            <h2 className="text-xl font-black text-white">
              Kebutuhan Penjemputan Tanpa Rekam Medis
            </h2>
            <p className="text-[18px] text-[#FAF9F6]/90 mt-1.5 leading-relaxed">
              Dasbor Pengurus RT hanya menerima instruksi logistik evakuasi
              tanpa membocorkan riwayat penyakit penghuni rumah:
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#B91C1C] text-white border-2 border-white/20 flex items-center justify-between">
            <span className="text-[18px] font-black tracking-tight">
              Wajib 2 Relawan + 1 Kursi Roda
            </span>
            <span className="text-xs font-mono font-black uppercase bg-black/30 px-2.5 py-1 rounded">
              SIAGA 1
            </span>
          </div>
        </article>
      </div>
    </section>
  );
}
