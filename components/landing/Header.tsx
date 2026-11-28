// src/components/landing/Header.tsx
"use client";

import React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";

const EASE_CUSTOM = [0.76, 0, 0.24, 1] as const;

interface HeaderProps {
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
  brandName?: string;
  onRequestAudit?: () => void;
}

export function Header({
  menuOpen,
  setMenuOpen,
  brandName = "WE FLASH",
  onRequestAudit,
}: HeaderProps) {
  return (
    <>
      {/* Skip to Content Link for Accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#1a8750] focus:text-white focus:font-bold focus:rounded-md focus:shadow-2xl focus:outline-none focus:ring-2 focus:ring-white"
      >
        Skip to content
      </a>

      {/* Fixed Sticky Header */}
      <motion.header
        initial={{ y: -50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5, ease: EASE_CUSTOM }}
        className="fixed top-0 left-0 right-0 z-40 px-5 sm:px-10 lg:px-14 py-4 flex items-center justify-between pointer-events-none"
      >
        {/* Left: Brand Logo */}
        <Link
          href="/"
          className="pointer-events-auto flex items-center gap-2.5 text-white group focus:outline-none focus:ring-2 focus:ring-[#1a8750] rounded-full p-1"
          aria-label={`${brandName} Home`}
        >
          <div className="w-10 h-10 rounded-full bg-[#101617]/90 backdrop-blur-md border border-white/20 group-hover:border-white/50 flex items-center justify-center transition shadow-lg">
            <svg
              className="w-5 h-5 text-white group-hover:scale-110 transition-transform duration-300"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
            </svg>
          </div>
          <span className="font-black text-sm tracking-tight text-white hidden xs:inline-block">
            {brandName}
          </span>
        </Link>

        {/* Right: WhatsApp link, Audit CTA, Burger Menu */}
        <div className="pointer-events-auto flex items-center gap-2.5 sm:gap-4">
          {/* WhatsApp Link (Hidden on Mobile) */}
          <a
            href="https://wa.me/6281234567890"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden md:inline-flex items-center gap-1.5 text-xs text-white/70 hover:text-white transition font-medium focus:outline-none focus:ring-1 focus:ring-white rounded px-2 py-1"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Chat via WhatsApp</span>
          </a>

          {/* Audit CTA Pill */}
          <Link
            href="/sandbox"
            onClick={onRequestAudit}
            className="inline-flex items-center gap-1.5 bg-white text-[#0b0f10] hover:bg-[#f1f0eb] text-xs font-bold px-4 py-2 rounded-full shadow-md transition active:scale-95 focus:outline-none focus:ring-2 focus:ring-emerald-400"
          >
            <span>Audit anfordern</span>
            <span className="text-xs">→</span>
          </Link>

          {/* Morphing Burger Button */}
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Menu öffnen oder schließen"
            aria-expanded={menuOpen}
            className="relative inline-flex items-center gap-2.5 bg-[#101617]/90 backdrop-blur-md border border-white/20 hover:border-white/50 text-white text-xs sm:text-sm font-semibold px-4 sm:px-5 py-2 rounded-full transition cursor-pointer active:scale-95 shadow-lg focus:outline-none focus:ring-2 focus:ring-emerald-400 overflow-hidden"
          >
            {/* Sliding Vertical Text Label */}
            <div className="relative h-4 w-12 sm:w-14 overflow-hidden text-left flex items-center">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={menuOpen ? "close" : "menu"}
                  initial={{ y: menuOpen ? 18 : -18, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: menuOpen ? -18 : 18, opacity: 0 }}
                  transition={{ duration: 0.35, ease: EASE_CUSTOM }}
                  className="absolute inset-0 flex items-center font-bold tracking-wide"
                >
                  {menuOpen ? "Close" : "Menu"}
                </motion.span>
              </AnimatePresence>
            </div>

            {/* 2-Line Morphing Burger Icon */}
            <div className="w-4 h-3.5 relative flex flex-col justify-between py-0.5">
              <motion.span
                animate={
                  menuOpen
                    ? { rotate: 45, y: 5 }
                    : { rotate: 0, y: 0 }
                }
                transition={{ duration: 0.35, ease: EASE_CUSTOM }}
                className="w-full h-0.5 bg-white rounded-full origin-center"
              />
              <motion.span
                animate={
                  menuOpen
                    ? { rotate: -45, y: -5 }
                    : { rotate: 0, y: 0 }
                }
                transition={{ duration: 0.35, ease: EASE_CUSTOM }}
                className="w-full h-0.5 bg-white rounded-full origin-center"
              />
            </div>
          </button>
        </div>
      </motion.header>
    </>
  );
}
