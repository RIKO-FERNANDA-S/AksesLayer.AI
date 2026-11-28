// components/landing/Header.tsx
"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";

const EASE_AWWWARDS = [0.16, 1, 0.3, 1] as const;

interface HeaderProps {
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
  brandName?: string;
}

export function Header({
  menuOpen,
  setMenuOpen,
  brandName = "KAWAL.AI",
}: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const [burgerHovered, setBurgerHovered] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 30);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <>
      {/* Skip to Content Link for Accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2.5 focus:bg-[#1a8750] focus:text-white focus:font-bold focus:rounded-lg focus:shadow-2xl focus:outline-none focus:ring-2 focus:ring-white"
      >
        Langsung ke konten utama
      </a>

      {/* Fixed Sticky Navbar with subtle backdrop-blur on scroll */}
      <motion.header
        initial={{ y: -40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.7, ease: EASE_AWWWARDS }}
        className={`fixed top-0 left-0 right-0 z-40 px-5 sm:px-10 lg:px-14 transition-all duration-300 flex items-center justify-between ${
          scrolled
            ? "py-3.5 bg-[#0b0f10]/80 backdrop-blur-md border-b border-white/10 shadow-lg"
            : "py-5 bg-transparent"
        }`}
      >
        {/* Kiri: Logo Brand */}
        <Link
          href="/"
          className="flex items-center gap-2.5 text-white group focus:outline-none focus:ring-2 focus:ring-[#3fb877] rounded-full p-1"
          aria-label={`Beranda ${brandName}`}
        >
          <div className="w-10 h-10 rounded-full bg-[#101617]/90 border border-white/20 group-hover:border-[#3fb877] flex items-center justify-center transition-colors shadow-lg">
            <svg
              className="w-5 h-5 text-white group-hover:text-[#3fb877] group-hover:scale-110 transition-all duration-300"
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
          <span className="font-black text-sm sm:text-base tracking-tight text-white">
            KAWAL<span className="text-[#3fb877]">.AI</span>
          </span>
        </Link>

        {/* Kanan: Mini CTA Sekunder + Tombol Burger Pill */}
        <div className="flex items-center gap-2.5 sm:gap-3.5">
          {/* Tombol Mini CTA Sekunder */}
          <Link
            href="/sandbox"
            className="hidden sm:inline-flex items-center gap-1.5 bg-white/10 hover:bg-white text-white hover:text-[#0b0f10] border border-white/15 text-xs font-bold px-4 py-2.5 rounded-full transition-all duration-300 active:scale-95 focus:outline-none focus:ring-2 focus:ring-[#3fb877]"
          >
            <span>Buka Aplikasi</span>
            <span className="text-xs leading-none">→</span>
          </Link>

          {/* Tombol Burger Pill dengan Hover Geser Garis & Text Roll Dinamis */}
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            onMouseEnter={() => setBurgerHovered(true)}
            onMouseLeave={() => setBurgerHovered(false)}
            aria-label={menuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
            aria-expanded={menuOpen}
            className="relative inline-flex items-center gap-3 bg-[#101617]/90 backdrop-blur-md border border-white/20 hover:border-white/50 text-white text-xs sm:text-sm font-semibold px-4 sm:px-5 py-2.5 rounded-full transition-colors cursor-pointer active:scale-95 shadow-lg focus:outline-none focus:ring-2 focus:ring-[#3fb877]"
          >
            {/* Dynamic Text Label ("Menu" <-> "Tutup") */}
            <div className="relative h-4 w-11 overflow-hidden flex items-center">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={menuOpen ? "tutup" : "menu"}
                  initial={{ y: menuOpen ? 16 : -16, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: menuOpen ? -16 : 16, opacity: 0 }}
                  transition={{ duration: 0.35, ease: EASE_AWWWARDS }}
                  className="absolute inset-0 flex items-center font-bold tracking-wide"
                >
                  {menuOpen ? "Tutup" : "Menu"}
                </motion.span>
              </AnimatePresence>
            </div>

            {/* Ikon 2 Garis Horizontal (=) dengan Hover Opposite Shift & Click X-Morph */}
            <div className="w-4 h-3 relative flex flex-col justify-between py-0.5">
              <motion.span
                animate={
                  menuOpen
                    ? { rotate: 45, y: 4.5, x: 0 }
                    : { rotate: 0, y: 0, x: burgerHovered ? 3 : 0 }
                }
                transition={{ duration: 0.35, ease: EASE_AWWWARDS }}
                className="w-full h-0.5 bg-white rounded-full origin-center block"
              />
              <motion.span
                animate={
                  menuOpen
                    ? { rotate: -45, y: -4.5, x: 0 }
                    : { rotate: 0, y: 0, x: burgerHovered ? -3 : 0 }
                }
                transition={{ duration: 0.35, ease: EASE_AWWWARDS }}
                className="w-full h-0.5 bg-white rounded-full origin-center block"
              />
            </div>
          </button>
        </div>
      </motion.header>
    </>
  );
}
