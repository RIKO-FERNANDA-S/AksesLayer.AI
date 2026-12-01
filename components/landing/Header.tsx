// components/landing/Header.tsx
"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { ShieldAlert, ArrowUpRight } from "lucide-react";

const SPRING_TACTILE = {
  type: "spring" as const,
  stiffness: 300,
  damping: 30,
};

interface HeaderProps {
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
}

export function Header({ menuOpen, setMenuOpen }: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const [burgerHovered, setBurgerHovered] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <>
      {/* Skip to Main Content Link (Wajib terlihat jelas saat fokus keyboard Tab) */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[60] focus:min-h-[48px] focus:px-6 focus:py-3 focus:bg-[#111827] focus:text-[#FAF9F6] focus:text-[18px] focus:font-bold focus:rounded-xl focus:shadow-2xl focus:outline-none focus:ring-4 focus:ring-[#B91C1C]"
      >
        Langsung ke konten utama
      </a>

      {/* Sticky Editorial Topbar */}
      <header
        className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 ${
          scrolled
            ? "bg-[#FAF9F6]/95 backdrop-blur-md border-b-2 border-[#111827]/15 py-3 shadow-sm"
            : "bg-[#FAF9F6]/85 backdrop-blur-sm border-b border-[#111827]/10 py-4"
        }`}
      >
        <div className="max-w-[1380px] mx-auto px-5 sm:px-8 lg:px-12 flex items-center justify-between gap-4">
          {/* Kiri: Brand Identity SIKAWAL (Target sentuh >= 48x48px) */}
          <Link
            href="/"
            aria-label="SIKAWAL - Kembali ke Beranda"
            className="inline-flex items-center gap-3 min-h-[48px] min-w-[48px] pr-3 rounded-xl group focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#B91C1C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F6]"
          >
            <span className="w-12 h-12 rounded-xl bg-[#111827] text-[#FAF9F6] group-hover:bg-[#B91C1C] transition-colors flex items-center justify-center shadow-sm">
              <ShieldAlert className="w-6 h-6" aria-hidden="true" />
            </span>
            <span className="flex flex-col">
              <span className="font-black text-xl sm:text-2xl tracking-tight text-[#111827] leading-none">
                SI<span className="text-[#B91C1C]">KAWAL</span>
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-[#374151] mt-0.5">
                Sistem Kesiapsiagaan Warga Rentan &amp; Evakuasi Lokal
              </span>
            </span>
          </Link>

          {/* Tengah: Navigasi Cepat Desktop (Font >= 18px, Target >= 48px) */}
          <nav
            aria-label="Navigasi bagian halaman"
            className="hidden lg:flex items-center gap-2"
          >
            {[
              { label: "3 Pilar Fitur", href: "#pilar-fitur" },
              { label: "Simulasi Skor", href: "#simulasi-skor" },
              { label: "Masuk (3 Peran)", href: "/login" },
              { label: "Daftar Baru", href: "/register" },
            ].map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="inline-flex items-center min-h-[48px] px-4 rounded-xl text-[18px] font-semibold text-[#111827] hover:bg-[#111827]/5 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#B91C1C]"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Kanan: Mini CTA + Tombol Burger Morphing 48x48px */}
          <div className="flex items-center gap-3">
            <Link
              href="/sandbox"
              className="hidden sm:inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[18px] font-bold shadow-sm transition-colors active:scale-98 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#111827] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F6]"
            >
              <span>Mulai Audit</span>
              <ArrowUpRight className="w-5 h-5" aria-hidden="true" />
            </Link>

            {/* Tombol Burger Morphing (>= 48x48px, gaya weflash.studio) */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={SPRING_TACTILE}
              onClick={() => setMenuOpen(!menuOpen)}
              onMouseEnter={() => setBurgerHovered(true)}
              onMouseLeave={() => setBurgerHovered(false)}
              aria-expanded={menuOpen}
              aria-controls="navigation-drawer"
              aria-label={
                menuOpen
                  ? "Tutup menu navigasi utama"
                  : "Buka menu navigasi utama"
              }
              className="inline-flex items-center justify-center gap-3 min-h-[48px] min-w-[48px] px-4 sm:px-5 py-2.5 rounded-xl border-2 border-[#111827] bg-[#FAF9F6] hover:bg-[#111827] text-[#111827] hover:text-[#FAF9F6] font-bold text-[18px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#B91C1C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F6]"
            >
              {/* Label Dinamis Menu <-> Tutup */}
              <div className="relative h-6 w-14 overflow-hidden flex items-center">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={menuOpen ? "tutup" : "menu"}
                    initial={{ y: menuOpen ? 20 : -20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: menuOpen ? -20 : 20, opacity: 0 }}
                    transition={SPRING_TACTILE}
                    className="absolute inset-0 flex items-center justify-center font-bold"
                  >
                    {menuOpen ? "Tutup" : "Menu"}
                  </motion.span>
                </AnimatePresence>
              </div>

              {/* Ikon 2 Garis Morphing ke X */}
              <div
                aria-hidden="true"
                className="w-5 h-3.5 relative flex flex-col justify-between py-0.5"
              >
                <motion.span
                  animate={
                    menuOpen
                      ? { rotate: 45, y: 5, x: 0 }
                      : { rotate: 0, y: 0, x: burgerHovered ? 2.5 : 0 }
                  }
                  transition={SPRING_TACTILE}
                  className="w-full h-0.5 bg-current rounded-full origin-center block"
                />
                <motion.span
                  animate={
                    menuOpen
                      ? { rotate: -45, y: -5, x: 0 }
                      : { rotate: 0, y: 0, x: burgerHovered ? -2.5 : 0 }
                  }
                  transition={SPRING_TACTILE}
                  className="w-full h-0.5 bg-current rounded-full origin-center block"
                />
              </div>
            </motion.button>
          </div>
        </div>
      </header>
    </>
  );
}
