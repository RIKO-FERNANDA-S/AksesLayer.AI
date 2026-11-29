// components/landing/InteractiveSimulationSection.tsx
"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  CheckSquare,
  Square,
  ArrowRight,
  Users,
  Accessibility,
  Calculator,
} from "lucide-react";

const SPRING_TACTILE = {
  type: "spring" as const,
  stiffness: 300,
  damping: 30,
};

interface HazardSimulationItem {
  id: string;
  zone: string;
  title: string;
  sop: string;
  weight: number;
  fixed: boolean;
}

const INITIAL_HAZARDS: HazardSimulationItem[] = [
  {
    id: "HAZ_1",
    zone: "Zona 1 • Kamar Tidur",
    title: "Lemari pakaian tinggi di samping kasur belum dipaku ke dinding",
    sop: "Pasang siku besi L-bracket ke tulang dinding agar tidak roboh menimpa kasur saat guncangan.",
    weight: 40,
    fixed: false,
  },
  {
    id: "HAZ_2",
    zone: "Zona 1 • Kamar Tidur",
    title: "Kasur berada tepat di bawah jendela kaca lebar tanpa tirai tebal",
    sop: "Geser posisi kepala kasur menjauhi kaca atau pasang kaca film penahan pecahan.",
    weight: 30,
    fixed: false,
  },
  {
    id: "HAZ_3",
    zone: "Zona 2 • Jalur Teras (< 90 cm)",
    title: "Undakan tinggi di pintu teras tanpa bidang miring (ramp) kursi roda",
    sop: "Pasang papan landai (ramp) kayu/besi portabel dan bersihkan pot yang mempersempit jalur < 90 cm.",
    weight: 30,
    fixed: false,
  },
];

/**
 * Bagian Simulasi Interaktif Rumus S = 0.45V + 0.35H + 0.20C
 * Memungkinkan lansia / keluarga mencoba langsung mekanisme Human-in-the-Loop
 * dengan tombol berukuran besar (>= 56px) dan teks >= 18px.
 */
export function InteractiveSimulationSection() {
  const [hazards, setHazards] = useState<HazardSimulationItem[]>(INITIAL_HAZARDS);

  // Profil contoh: Lansia pengguna kursi roda (V = 90), Pendamping bekerja siang hari (C = 60)
  const V_SCORE = 90;
  const C_SCORE = 60;

  const remainingHazardScore = hazards.reduce(
    (sum, item) => (item.fixed ? sum : sum + item.weight),
    0
  );

  // S = 0.45V + 0.35H + 0.20C
  const priorityScore = Math.round(
    0.45 * V_SCORE + 0.35 * remainingHazardScore + 0.2 * C_SCORE
  );

  const toggleHazardFixed = (id: string) => {
    setHazards((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, fixed: !item.fixed } : item
      )
    );
  };

  const isCritical = priorityScore >= 65;

  return (
    <section
      id="simulasi-skor"
      aria-labelledby="simulasi-heading"
      className="py-20 sm:py-28 px-5 sm:px-8 lg:px-12 max-w-[1380px] mx-auto border-t-2 border-[#111827]"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Kolom Kiri: Daftar Verifikasi Keluarga (7 Kolom) */}
        <div className="lg:col-span-7">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[#FEF2F2] border border-[#B91C1C] text-[#B91C1C] text-sm font-black uppercase tracking-wider mb-4">
            <Calculator className="w-4 h-4" aria-hidden="true" />
            <span>Simulasi Interaktif Before-After</span>
          </span>
          <h2
            id="simulasi-heading"
            className="text-3xl sm:text-5xl font-black tracking-tight text-[#111827] leading-[1.1]"
          >
            Sentuh &amp; Tandai Perbaikan untuk Menurunkan Skor Risiko.
          </h2>
          <p className="text-[18px] sm:text-[20px] text-[#374151] leading-[1.65] mt-3">
            Tekan salah satu kartu rintangan di bawah ini untuk melihat bagaimana
            rumus deterministik{" "}
            <strong className="font-mono text-[#111827]">
              S = 0.45V + 0.35H + 0.20C
            </strong>{" "}
            memperbarui status keselamatan rumah dan instruksi relawan RT secara
            seketika:
          </p>

          <div className="mt-8 space-y-4">
            {hazards.map((item) => (
              <motion.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.99 }}
                transition={SPRING_TACTILE}
                onClick={() => toggleHazardFixed(item.id)}
                aria-pressed={item.fixed}
                className={`w-full text-left p-5 sm:p-6 rounded-2xl border-2 transition-all cursor-pointer flex items-start justify-between gap-4 min-h-[88px] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#B91C1C] ${
                  item.fixed
                    ? "bg-[#ECFDF5] border-[#166534] text-[#111827]"
                    : "bg-white border-[#111827] hover:bg-[#111827]/[0.03] text-[#111827]"
                }`}
              >
                <div className="flex items-start gap-4">
                  {item.fixed ? (
                    <CheckSquare
                      className="w-8 h-8 text-[#166534] flex-shrink-0 mt-1"
                      aria-hidden="true"
                    />
                  ) : (
                    <Square
                      className="w-8 h-8 text-[#B91C1C] flex-shrink-0 mt-1"
                      aria-hidden="true"
                    />
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-mono font-bold uppercase px-2.5 py-0.5 rounded bg-[#111827] text-white">
                        {item.zone}
                      </span>
                      <span
                        className={`text-sm font-bold px-2.5 py-0.5 rounded ${
                          item.fixed
                            ? "bg-[#166534] text-white"
                            : "bg-[#B91C1C] text-white"
                        }`}
                      >
                        {item.fixed
                          ? "SUDAH DIPERBAIKI (-" + item.weight + " Poin)"
                          : "BAHAYA AKTIF (+" + item.weight + " Poin)"}
                      </span>
                    </div>
                    <h3
                      className={`text-xl font-black mt-2 ${
                        item.fixed ? "line-through text-[#374151]" : "text-[#111827]"
                      }`}
                    >
                      {item.title}
                    </h3>
                    <p className="text-[18px] text-[#374151] mt-1 leading-relaxed">
                      <strong className="text-[#111827]">SOP BNPB:</strong>{" "}
                      {item.sop}
                    </p>
                  </div>
                </div>
              </motion.button>
            ))}
          </div>
        </div>

        {/* Kolom Kanan: Panel Hasil Skor & Kartu Instruksi Relawan (5 Kolom) */}
        <div className="lg:col-span-5 lg:sticky lg:top-28 p-7 sm:p-8 rounded-3xl border-2 border-[#111827] bg-white shadow-lg">
          <div className="flex items-center justify-between border-b-2 border-[#111827]/15 pb-4">
            <span className="text-sm font-mono font-bold uppercase text-[#374151]">
              Hasil Triase Real-Time
            </span>
            <span
              className={`px-3.5 py-1 rounded-full text-sm font-black uppercase ${
                isCritical
                  ? "bg-[#B91C1C] text-white"
                  : "bg-[#166534] text-white"
              }`}
            >
              {isCritical ? "Prioritas Merah (Kritis)" : "Prioritas Terkendali"}
            </span>
          </div>

          {/* Angka Skor Besar */}
          <div className="my-6 flex items-baseline justify-between">
            <div>
              <span className="text-sm font-bold uppercase text-[#374151] block">
                Skor Prioritas Evakuasi (S)
              </span>
              <span
                className={`text-6xl sm:text-7xl font-black tracking-tight ${
                  isCritical ? "text-[#B91C1C]" : "text-[#166534]"
                }`}
              >
                {priorityScore}
              </span>
              <span className="text-2xl font-bold text-[#374151]"> / 100</span>
            </div>

            <div className="text-right font-mono text-sm text-[#111827] space-y-1">
              <div>0.45 × V({V_SCORE}) = 40.5</div>
              <div>
                0.35 × H({remainingHazardScore}) ={" "}
                {(0.35 * remainingHazardScore).toFixed(1)}
              </div>
              <div>0.20 × C({C_SCORE}) = 12.0</div>
            </div>
          </div>

          {/* Kartu Instruksi Relawan RT */}
          <div className="p-5 rounded-2xl bg-[#111827] text-[#FAF9F6] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-wider text-[#FAF9F6]/80">
                Kartu Dispatch Dasbor RT &amp; BPBD
              </span>
              <Accessibility className="w-5 h-5 text-[#FCA5A5]" aria-hidden="true" />
            </div>

            <div className="p-3.5 rounded-xl bg-[#B91C1C] text-white flex items-center gap-3">
              <Users className="w-6 h-6 flex-shrink-0" aria-hidden="true" />
              <span className="text-[18px] font-black">
                Wajib 2 Relawan + 1 Kursi Roda
              </span>
            </div>

            <p className="text-[16px] text-[#FAF9F6]/90 leading-relaxed">
              {remainingHazardScore > 0
                ? "Perhatian Regu Jemput: Masih terdapat rintangan fisik di jalur kamar/teras. Bawa papan ramp portabel."
                : "Jalur Kamar & Teras Bersih: Seluruh rintangan fisik telah dirapikan keluarga. Penjemputan kursi roda dapat langsung dilakukan."}
            </p>
          </div>

          <Link
            href="/sandbox"
            className="mt-6 w-full inline-flex items-center justify-center gap-3 min-h-[56px] px-6 py-4 rounded-2xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[18px] font-bold shadow-md transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#111827]"
          >
            <span>Audit Rumah Anda dengan Kamera</span>
            <ArrowRight className="w-5 h-5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
