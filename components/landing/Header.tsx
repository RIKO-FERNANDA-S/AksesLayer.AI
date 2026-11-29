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
      {/* Visible Skip to Main Content Link for Keyboard & Screen Reader Users */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:min-h-[48px] focus:px-5 focus:py-3 focus:bg-[#1a8750] focus:text-white focus:text-base focus:font-bold focus:rounded-xl focus:shadow-2xl focus:outline-none focus:ring-4 focus:ring-white"
      >
        Skip to main content (Langsung ke konten utama)
      </a>

      {/* Fixed Sticky Navbar with subtle backdrop-blur on scroll */}
      <motion.header
        initial={{ y: -40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.7, ease: EASE_AWWWARDS }}
        className={`fixed top-0 left-0 right-0 z-40 px-5 sm:px-10 lg:px-14 transition-all duration-300 flex items-center justify-between ${
          scrolled
            ? "py-3 bg-[#0b0f10]/85 backdrop-blur-md border-b border-white/15 shadow-lg"
            : "py-4 sm:py-5 bg-transparent"
        }`}
      >
        {/* Kiri: Logo Brand (Touch target >= 48x48px) */}
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 min-h-[48px] min-w-[48px] px-2 text-white group rounded-full focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#3fb877] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0f10]"
          aria-label={`Beranda ${brandName}`}
        >
          <div className="w-11 h-11 rounded-full bg-[#101617]/95 border border-white/25 group-hover:border-[#3fb877] flex items-center justify-center transition-colors shadow-lg">
            <svg
              aria-hidden="true"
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
          <span className="font-black text-base tracking-tight text-white">
            KAWAL<span className="text-[#3fb877]">.AI</span>
          </span>
        </Link>

        {/* Kanan: Mini CTA Sekunder + Tombol Burger Pill (Min 48x48px) */}
        <div className="flex items-center gap-3">
          {/* Tombol Mini CTA Sekunder */}
          <Link
            href="/sandbox"
            className="hidden sm:inline-flex items-center justify-center gap-2 min-h-[48px] bg-white/10 hover:bg-white text-white hover:text-[#0b0f10] border border-white/25 text-sm font-bold px-5 py-2.5 rounded-full transition-all duration-300 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#3fb877] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0f10]"
          >
            <span>Buka Aplikasi</span>
            <span aria-hidden="true" className="text-sm leading-none">
              →
            </span>
          </Link>

          {/* Tombol Burger Pill (Min 48x48px, Hover Geser Garis & Text Roll Dinamis) */}
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            onMouseEnter={() => setBurgerHovered(true)}
            onMouseLeave={() => setBurgerHovered(false)}
            aria-label={menuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
            aria-expanded={menuOpen}
            className="relative inline-flex items-center justify-center gap-3 min-h-[48px] min-w-[48px] bg-[#101617]/95 backdrop-blur-md border border-white/25 hover:border-white/60 text-white text-sm font-bold px-5 py-2.5 rounded-full transition-colors cursor-pointer active:scale-95 shadow-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#3fb877] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0f10]"
          >
            {/* Dynamic Text Label ("Menu" <-> "Tutup") */}
            <div className="relative h-5 w-12 overflow-hidden flex items-center">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={menuOpen ? "tutup" : "menu"}
                  initial={{ y: menuOpen ? 18 : -18, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: menuOpen ? -18 : 18, opacity: 0 }}
                  transition={{ duration: 0.35, ease: EASE_AWWWARDS }}
                  className="absolute inset-0 flex items-center font-bold tracking-wide"
                >
                  {menuOpen ? "Tutup" : "Menu"}
                </motion.span>
              </AnimatePresence>
            </div>

            {/* Ikon 2 Garis Horizontal (=) dengan Hover Opposite Shift & Click X-Morph */}
            <div
              aria-hidden="true"
              className="w-4 h-3 relative flex flex-col justify-between py-0.5"
            >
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
