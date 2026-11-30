// components/landing/FeaturePillars.tsx
"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  Camera,
  UserCheck,
  ShieldAlert,
  CheckCircle2,
  ArrowUpRight,
} from "lucide-react";

const PILLARS = [
  {
    number: "01",
    badge: "Dual-Zone Closed-Vocabulary AI",
    title: "Audit Kamera Dual-Zone Standar BNPB & PUPR",
    description:
      "Warga cukup memotret 2 area kritis: Zona 1 (Kamar Tidur Lansia) dan Zona 2 (Jalur Keluar/Teras). AI Sensor hanya memetakan temuan ke katalog bahaya resmi BNPB & pedoman lebar kursi roda 90 cm PUPR — tidak pernah mengarang bahaya di luar katalog.",
    highlights: [
      "Deteksi lemari tanpa pengait, kasur di bawah kaca, & undakan tanpa ramp",
      "Kompresi gambar otomatis di browser (< 150 KB) hemat kuota darurat",
      "Filter deterministik menolak deteksi dengan tingkat keyakinan < 75%",
    ],
    ctaLabel: "Coba Kamera Audit Dual-Zone",
    icon: Camera,
  },
  {
    number: "02",
    badge: "Human-in-the-Loop & Rumus Deterministik",
    title: "Verifikasi Keluarga & Skor Before-After Real-Time",
    description:
      "AI bertindak sebagai sensor terbatas, sedangkan keluarga dan kode deterministik bertindak sebagai hakim. Keluarga dapat membatalkan centang temuan yang kurang tepat dan langsung melihat penurunan skor risiko saat perabot dirapikan.",
    highlights: [
      "Rumus transparan: S = 0.45V (Kerentanan) + 0.35H (Bahaya) + 0.20C (Pendamping)",
      "Tombol 'Tandai Sudah Diperbaiki' menurunkan skor risiko seketika",
      "SOP mitigasi praktis dalam Bahasa Indonesia sehari-hari yang ramah lansia",
    ],
    ctaLabel: "Simulasikan Penurunan Skor",
    icon: UserCheck,
  },
  {
    number: "03",
    badge: "Privacy-by-Design Evacuation Dispatch",
    title: "Dasbor Prioritas Penjemputan Pengurus RT",
    description:
      "Melindungi martabat dan privasi warga rentan. Pengurus dan relawan RT tidak pernah melihat diagnosis medis pribadi, melainkan langsung menerima daftar prioritas evakuasi beserta jumlah personel dan alat bantu yang dibutuhkan.",
    highlights: [
      "Output operasional tegas: 'Wajib 2 Relawan + 1 Kursi Roda'",
      "Pemetaan rumah prioritas merah, kuning, dan hijau untuk regu penjemput RT",
      "Pantauan kesiapsiagaan warga lingkungan RT sebelum dan sesudah perbaikan mandiri",
    ],
    ctaLabel: "Buka Dasbor Prioritas Admin RT",
    icon: ShieldAlert,
  },
];

export function FeaturePillars() {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);

    const mm = gsap.matchMedia();

    mm.add(
      {
        canAnimate: "(prefers-reduced-motion: no-preference)",
      },
      (context) => {
        const { canAnimate } = context.conditions as { canAnimate: boolean };
        if (!canAnimate) return;

        gsap.fromTo(
          ".pillar-card",
          { opacity: 0, y: 44 },
          {
            opacity: 1,
            y: 0,
            duration: 0.75,
            stagger: 0.15,
            ease: "power3.out",
            scrollTrigger: {
              trigger: sectionRef.current,
              start: "top 80%",
              toggleActions: "play none none none",
            },
          }
        );
      },
      sectionRef
    );

    return () => mm.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="pilar-fitur"
      aria-labelledby="pillars-heading"
      className="py-20 sm:py-28 px-5 sm:px-8 lg:px-12 max-w-[1380px] mx-auto border-t-2 border-[#111827]"
    >
      {/* Header Bagian 3 Pilar */}
      <div className="max-w-4xl mb-14">
        <span className="inline-block px-3.5 py-1.5 rounded-lg bg-[#111827] text-[#FAF9F6] text-sm font-mono font-bold uppercase tracking-wider mb-4">
          Arsitektur Hybrid Neuro-Symbolic
        </span>
        <h2
          id="pillars-heading"
          className="text-3xl sm:text-5xl font-black tracking-tight text-[#111827] leading-[1.1]"
        >
          Tiga Pilar Perlindungan Evakuasi bagi{" "}
          <span className="text-[#B91C1C]">Lansia &amp; Disabilitas.</span>
        </h2>
        <p className="text-[18px] sm:text-[20px] text-[#374151] leading-[1.65] mt-4">
          Memadukan kecepatan deteksi visual AI dengan kepastian rumus
          deterministik standar kebencanaan nasional agar tidak ada warga rentan
          yang tertinggal saat gempa.
        </p>
      </div>

      {/* Grid 3 Pilar Fitur Utama */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {PILLARS.map((pillar) => {
          const IconComponent = pillar.icon;
          return (
            <article
              key={pillar.number}
              className="pillar-card p-7 sm:p-8 rounded-3xl border-2 border-[#111827] bg-white shadow-sm flex flex-col justify-between gap-6"
            >
              <div>
                {/* Nomor & Badge Pilar */}
                <div className="flex items-center justify-between gap-3 mb-6">
                  <span className="w-14 h-14 rounded-2xl bg-[#111827] text-[#FAF9F6] font-mono font-black text-xl flex items-center justify-center">
                    {pillar.number}
                  </span>
                  <span className="px-3.5 py-1.5 rounded-full bg-[#FAF9F6] border border-[#111827]/25 text-sm font-bold text-[#111827]">
                    {pillar.badge}
                  </span>
                </div>

                {/* Ikon & Judul Pilar */}
                <div className="flex items-center gap-3 mb-3">
                  <IconComponent
                    className="w-7 h-7 text-[#B91C1C] flex-shrink-0"
                    aria-hidden="true"
                  />
                  <h3 className="text-2xl font-black text-[#111827] leading-snug">
                    {pillar.title}
                  </h3>
                </div>

                {/* Deskripsi (>= 18px) */}
                <p className="text-[18px] text-[#374151] leading-[1.65] mt-2">
                  {pillar.description}
                </p>

                {/* Poin Keunggulan */}
                <ul className="mt-6 space-y-3 border-t border-[#111827]/15 pt-5">
                  {pillar.highlights.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-3 text-[18px] text-[#111827] font-medium leading-snug"
                    >
                      <CheckCircle2
                        className="w-6 h-6 text-[#166534] flex-shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Tombol Aksi per Pilar (Min 52px) */}
              <Link
                href="/sandbox"
                className="inline-flex items-center justify-between min-h-[52px] px-5 py-3.5 rounded-xl bg-[#FAF9F6] hover:bg-[#111827] text-[#111827] hover:text-[#FAF9F6] border-2 border-[#111827] text-[18px] font-bold transition-colors group focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#B91C1C]"
              >
                <span>{pillar.ctaLabel}</span>
                <ArrowUpRight
                  className="w-5 h-5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform"
                  aria-hidden="true"
                />
              </Link>
            </article>
          );
        })}
      </div>
    </section>
  );
}
