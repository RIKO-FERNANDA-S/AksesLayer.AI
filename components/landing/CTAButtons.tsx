// components/landing/CTAButtons.tsx
"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Camera, LayoutDashboard, ArrowRight } from "lucide-react";

const SPRING_TACTILE = {
  type: "spring" as const,
  stiffness: 300,
  damping: 30,
};

interface CTAButtonsProps {
  primaryHref?: string;
  secondaryHref?: string;
}

/**
 * Dual CTA Tegas Ramah Lansia & Disabilitas:
 * 1. Primer: "Mulai Audit Rumah" (Kontras tinggi #B91C1C, min-h 56px, font >= 18px)
 * 2. Sekunder: "Lihat Dasbor RT & BPBD" (Border tegas #111827, min-h 56px, font >= 18px)
 */
export function CTAButtons({
  primaryHref = "/sandbox",
  secondaryHref = "/petugas/login",
}: CTAButtonsProps) {
  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full sm:w-auto">
      {/* 1. Tombol CTA Primer: Mulai Audit Rumah */}
      <motion.div
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.97 }}
        transition={SPRING_TACTILE}
        className="w-full sm:w-auto"
      >
        <Link
          href={primaryHref}
          className="group inline-flex items-center justify-center gap-3 min-h-[56px] min-w-[48px] w-full sm:w-auto px-7 py-4 rounded-2xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[18px] sm:text-[19px] font-bold shadow-[0_10px_25px_-5px_rgba(185,28,28,0.45)] transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#111827] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F6]"
        >
          <Camera className="w-6 h-6 flex-shrink-0" aria-hidden="true" />
          <span>Mulai Audit Rumah</span>
          <ArrowRight
            className="w-5 h-5 flex-shrink-0 group-hover:translate-x-1 transition-transform"
            aria-hidden="true"
          />
        </Link>
      </motion.div>

      {/* 2. Tombol CTA Sekunder: Lihat Dasbor RT & BPBD */}
      <motion.div
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.97 }}
        transition={SPRING_TACTILE}
        className="w-full sm:w-auto"
      >
        <Link
          href={secondaryHref}
          className="group inline-flex items-center justify-center gap-3 min-h-[56px] min-w-[48px] w-full sm:w-auto px-7 py-4 rounded-2xl border-2 border-[#111827] bg-white hover:bg-[#111827] text-[#111827] hover:text-[#FAF9F6] text-[18px] sm:text-[19px] font-bold shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#B91C1C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F6]"
        >
          <LayoutDashboard
            className="w-6 h-6 flex-shrink-0"
            aria-hidden="true"
          />
          <span>Lihat Dasbor RT &amp; BPBD</span>
        </Link>
      </motion.div>
    </div>
  );
}
