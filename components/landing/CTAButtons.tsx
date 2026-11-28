// src/components/landing/CTAButtons.tsx
"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";

const EASE_CUSTOM = [0.76, 0, 0.24, 1] as const;

interface CTAButtonsProps {
  onStartTour: () => void;
  isTourActive?: boolean;
  primaryText?: string;
  primaryHref?: string;
}

export function CTAButtons({
  onStartTour,
  isTourActive = false,
  primaryText = "Strategiegespräch vereinbaren",
  primaryHref = "/sandbox",
}: CTAButtonsProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.45, ease: EASE_CUSTOM }}
      className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 sm:gap-4 w-full sm:w-auto"
    >
      {/* Primary Solid Button with Fill Animation & Sliding Arrow */}
      <Link
        href={primaryHref}
        className="group relative inline-flex items-center justify-center gap-3 bg-[#1a8750] text-white font-bold text-xs sm:text-sm px-6 sm:px-7 py-3.5 sm:py-4 rounded-xl shadow-xl overflow-hidden cursor-pointer active:scale-95 transition-transform duration-200 focus:outline-none focus:ring-2 focus:ring-[#3fb877]"
      >
        {/* Fill animation from bottom */}
        <span className="absolute inset-0 bg-[#146e41] translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out -z-0" />

        {/* Content */}
        <span className="relative z-10">{primaryText}</span>
        <span className="relative z-10 text-base leading-none transition-transform duration-300 ease-out group-hover:translate-x-1.5">
          →
        </span>
      </Link>

      {/* Secondary Outline Button with Invert Hover Effect */}
      <button
        type="button"
        onClick={onStartTour}
        className={`group relative inline-flex items-center justify-center gap-2.5 border border-white/25 font-semibold text-xs sm:text-sm px-5 sm:px-6 py-3.5 sm:py-4 rounded-full transition-all duration-200 cursor-pointer active:scale-95 focus:outline-none focus:ring-2 focus:ring-white ${
          isTourActive
            ? "bg-red-500/20 border-red-400 text-red-300 hover:bg-red-500 hover:text-white"
            : "bg-[#101617]/70 text-white hover:bg-white hover:text-[#0b0f10] hover:border-white shadow-lg"
        }`}
      >
        <span className="text-xs transition-transform duration-200 group-hover:scale-125">
          {isTourActive ? "⏹" : "▶"}
        </span>
        <span>
          {isTourActive ? "Tour stoppen" : "Blitztour starten · 20 Sek."}
        </span>
      </button>
    </motion.div>
  );
}
