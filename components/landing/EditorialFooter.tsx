// components/landing/EditorialFooter.tsx
"use client";

import React from "react";
import Link from "next/link";
import { ShieldAlert, ArrowUpRight } from "lucide-react";

export function EditorialFooter() {
  return (
    <footer className="bg-[#111827] text-[#FAF9F6] border-t-4 border-[#B91C1C] pt-16 pb-12 px-5 sm:px-8 lg:px-12">
      <div className="max-w-[1380px] mx-auto">
        {/* Banner CTA Penutup */}
        <div className="p-8 sm:p-12 rounded-3xl bg-[#FAF9F6] text-[#111827] border-2 border-[#111827] flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 mb-14">
          <div className="max-w-2xl">
            <span className="inline-block px-3.5 py-1 rounded-full bg-[#B91C1C] text-white text-sm font-bold uppercase tracking-wider mb-3">
              Siaga Sebelum Bencana
            </span>
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-[#111827] leading-tight">
              Siapkan Jalur Evakuasi Aman bagi Orang Tua &amp; Keluarga Hari Ini.
            </h2>
            <p className="text-[18px] sm:text-[20px] text-[#374151] mt-3 leading-relaxed">
              Gratis, tanpa instalasi rumit, dan bekerja langsung dari kamera
              browser ponsel Anda dengan perlindungan privasi penuh.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 w-full lg:w-auto">
            <Link
              href="/sandbox"
              className="inline-flex items-center justify-center gap-3 min-h-[56px] px-8 py-4 rounded-2xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[18px] font-bold shadow-lg transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#111827]"
            >
              <span>Mulai Audit Rumah</span>
              <ArrowUpRight className="w-5 h-5" aria-hidden="true" />
            </Link>
            <Link
              href="/sandbox"
              className="inline-flex items-center justify-center gap-3 min-h-[56px] px-7 py-4 rounded-2xl border-2 border-[#111827] bg-white hover:bg-[#111827] text-[#111827] hover:text-[#FAF9F6] text-[18px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#B91C1C]"
            >
              <span>Lihat Dasbor RT &amp; BPBD</span>
            </Link>
          </div>
        </div>

        {/* Informasi Bawah & Wordmark Editorial */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-white/15">
          <div className="md:col-span-6 space-y-3">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-[#B91C1C] text-white flex items-center justify-center">
                <ShieldAlert className="w-6 h-6" aria-hidden="true" />
              </span>
              <span className="font-black text-2xl tracking-tight text-white">
                KAWAL<span className="text-[#FCA5A5]">.AI</span>
              </span>
            </div>
            <p className="text-[18px] text-[#FAF9F6]/85 max-w-xl leading-relaxed">
              Sistem Triase Kerentanan Spasial &amp; Evakuasi Bencana Inklusif.
              Dirancang dengan standar keterbacaan tinggi (WCAG 2.1 AAA) untuk
              lansia, penyandang disabilitas, keluarga, dan relawan tanggap
              darurat.
            </p>
          </div>

          <div className="md:col-span-3 space-y-2 text-[18px]">
            <h3 className="font-bold text-white uppercase text-sm tracking-wider font-mono">
              Standar Teknis
            </h3>
            <p className="text-[#FAF9F6]/80">Katalog Bahaya BNPB</p>
            <p className="text-[#FAF9F6]/80">Pedoman Akses PUPR (90 cm)</p>
            <p className="text-[#FAF9F6]/80">Zero-Hallucination AI Sensor</p>
          </div>

          <div className="md:col-span-3 space-y-2 text-[18px]">
            <h3 className="font-bold text-white uppercase text-sm tracking-wider font-mono">
              Akses Cepat
            </h3>
            <div>
              <Link
                href="/sandbox"
                className="inline-block py-1 text-[#FAF9F6]/85 hover:text-white underline"
              >
                Mode Warga (Audit Kamera)
              </Link>
            </div>
            <div>
              <Link
                href="/sandbox"
                className="inline-block py-1 text-[#FAF9F6]/85 hover:text-white underline"
              >
                Dasbor Prioritas RT
              </Link>
            </div>
            <div>
              <Link
                href="/sandbox"
                className="inline-block py-1 text-[#FAF9F6]/85 hover:text-white underline"
              >
                Analitik BPBD &amp; CSR
              </Link>
            </div>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-[16px] text-[#FAF9F6]/75">
          <span>
            &copy; 2026 KAWAL.AI — Human-Centered Engineering for Inclusive
            Disaster Triage.
          </span>
          <span className="font-mono">
            Kontras Tinggi #FAF9F6 / #111827 • Font Minimum 18px • Target Sentuh
            48×48px
          </span>
        </div>
      </div>
    </footer>
  );
}
