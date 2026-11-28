// components/landing/LogoMarquee.tsx
"use client";

import React from "react";

const STANDARDS_ITEMS = [
  "STANDAR EVAKUASI BNPB",
  "PEDOMAN AKSES KURSI RODA PUPR (90 CM)",
  "AI SENSOR CLOSED-VOCABULARY ZERO-HALLUCINATION",
  "PRIVASI BY DESIGN TANPA REKAM MEDIS",
  "TRIASE DETERMINISTIK S_PRIORITY",
  "GOTONG ROYONG SIAGA RT & BPBD",
  "ARKAVIDIA 11.0 — INCLUSIVE ACCESS",
];

export function LogoMarquee() {
  return (
    <section
      id="showcase"
      className="bg-[#101617] border-y border-white/12 py-4 overflow-hidden select-none"
    >
      {/* Strip Marquee Infinite (Duplikasi 2x untuk loop mulus, pause saat hover) */}
      <div className="animate-marquee flex items-center gap-10 whitespace-nowrap text-xs font-bold uppercase tracking-[0.14em] text-white/60">
        {STANDARDS_ITEMS.map((item, idx) => (
          <React.Fragment key={`marquee-1-${idx}`}>
            <span className="hover:text-white transition-colors">{item}</span>
            <span className="text-[#3fb877]">•</span>
          </React.Fragment>
        ))}
        {STANDARDS_ITEMS.map((item, idx) => (
          <React.Fragment key={`marquee-2-${idx}`}>
            <span className="hover:text-white transition-colors">{item}</span>
            <span className="text-[#3fb877]">•</span>
          </React.Fragment>
        ))}
      </div>
    </section>
  );
}
