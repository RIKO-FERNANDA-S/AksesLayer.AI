// components/landing/CTAButtons.tsx
"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";

const EASE_AWWWARDS = [0.16, 1, 0.3, 1] as const;

interface CTAButtonsProps {
  onStartTour: () => void;
  isTourActive?: boolean;
  primaryText?: string;
  primaryHref?: string;
  secondaryText?: string;
}

/**
 * Wrapper Magnetic Hover (±6px mengikuti posisi kursor, kembali memantul spring stiffness: 300, damping: 30)
 */
function MagneticButtonWrapper({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!ref.current) return;
    const { clientX, clientY } = e;
    const { left, top, width, height } = ref.current.getBoundingClientRect();
    const centerX = left + width / 2;
    const centerY = top + height / 2;
    const deltaX = ((clientX - centerX) / (width / 2)) * 6;
    const deltaY = ((clientY - centerY) / (height / 2)) * 6;
    setPosition({ x: deltaX, y: deltaY });
  };

  const handleMouseLeave = () => {
    setPosition({ x: 0, y: 0 });
  };

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      animate={{ x: position.x, y: position.y }}
      transition={{ type: "spring", stiffness: 300, damping: 30, mass: 0.6 }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function CTAButtons({
  onStartTour,
  isTourActive = false,
  primaryText = "Mulai Audit Ruangan Warga",
  primaryHref = "/sandbox",
  secondaryText = "Mulai Tur Cepat · 20 Detik",
}: CTAButtonsProps) {
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        delayChildren: 0.55,
        staggerChildren: 0.1,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.65,
        ease: EASE_AWWWARDS,
      },
    },
  };

  const activeSecondaryLabel = isTourActive ? "Hentikan Tur Cepat" : secondaryText;

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 sm:gap-4 w-full sm:w-auto"
    >
      {/* 1. Primary CTA (Solid High-Contrast, Min 52px Height, Bold Focus Ring) */}
      <motion.div variants={itemVariants} className="w-full sm:w-auto">
        <MagneticButtonWrapper className="w-full sm:w-auto">
          <Link
            href={primaryHref}
            className="group relative inline-flex items-center justify-center gap-3 bg-[#1a8750] text-white font-bold text-sm sm:text-base px-7 py-4 rounded-xl shadow-[0_12px_30px_-8px_rgba(26,135,80,0.55)] overflow-hidden cursor-pointer active:scale-95 transition-all duration-300 w-full sm:w-auto min-h-[52px] min-w-[48px] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#3fb877] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0f10]"
          >
            {/* Background Fill Hover Naik dari Bawah */}
            <span className="absolute inset-0 bg-[#13683d] translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]" />

            {/* Text-Roll Hover Container */}
            <span className="relative z-10 inline-flex flex-col h-5 overflow-hidden leading-5">
              <span className="block transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-full">
                {primaryText}
              </span>
              <span
                aria-hidden="true"
                className="block transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-full text-[#e2f9ec]"
              >
                {primaryText}
              </span>
            </span>

            {/* Panah Bergeser saat Hover */}
            <span
              aria-hidden="true"
              className="relative z-10 text-base leading-none transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-1.5"
            >
              →
            </span>
          </Link>
        </MagneticButtonWrapper>
      </motion.div>

      {/* 2. Secondary CTA (Outline / Ghost + Ikon, Min 52px Height, Bold Focus Ring) */}
      <motion.div variants={itemVariants} className="w-full sm:w-auto">
        <MagneticButtonWrapper className="w-full sm:w-auto">
          <button
            type="button"
            onClick={onStartTour}
            className={`group relative inline-flex items-center justify-center gap-2.5 border font-semibold text-sm sm:text-base px-6 py-4 rounded-full overflow-hidden transition-all duration-300 cursor-pointer active:scale-95 w-full sm:w-auto min-h-[52px] min-w-[48px] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0f10] ${
              isTourActive
                ? "bg-red-500/20 border-red-400 text-red-200 hover:border-red-400"
                : "bg-[#101617]/85 border-white/30 text-white hover:border-white shadow-lg"
            }`}
          >
            {/* Background Fill Invert Naik dari Bawah */}
            <span
              className={`absolute inset-0 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                isTourActive ? "bg-red-600" : "bg-white"
              }`}
            />

            {/* Ikon Kecil */}
            <span
              aria-hidden="true"
              className={`relative z-10 text-xs transition-colors duration-300 ${
                isTourActive
                  ? "text-red-300 group-hover:text-white"
                  : "text-[#3fb877] group-hover:text-[#0b0f10]"
              }`}
            >
              {isTourActive ? "⏹" : "▶"}
            </span>

            {/* Text-Roll Hover Container */}
            <span className="relative z-10 inline-flex flex-col h-5 overflow-hidden leading-5">
              <span
                className={`block transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-full ${
                  isTourActive ? "group-hover:text-white" : "group-hover:text-[#0b0f10]"
                }`}
              >
                {activeSecondaryLabel}
              </span>
              <span
                aria-hidden="true"
                className={`block transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-full font-bold ${
                  isTourActive ? "text-white" : "text-[#0b0f10]"
                }`}
              >
                {activeSecondaryLabel}
              </span>
            </span>
          </button>
        </MagneticButtonWrapper>
      </motion.div>
    </motion.div>
  );
}
