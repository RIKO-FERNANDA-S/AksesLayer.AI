// components/landing/MenuOverlay.tsx
"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowUpRight, ShieldCheck, Users, Camera, X } from "lucide-react";

const SPRING_TACTILE = {
  type: "spring" as const,
  stiffness: 300,
  damping: 30,
};

interface MenuOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

export function MenuOverlay({ isOpen, onClose }: MenuOverlayProps) {
  // Dukungan tombol Escape & kunci scroll body saat drawer terbuka
  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  const menuLinks = [
    {
      num: "01",
      title: "Mulai Audit Rumah (Kamar & Teras)",
      desc: "Pindai bahaya gempa dengan kamera HP & AI Sensor tertutup standar BNPB",
      href: "/sandbox",
      icon: Camera,
    },
    {
      num: "02",
      title: "Lihat Dasbor Prioritas Admin RT",
      desc: "Pantau daftar prioritas penjemputan warga rentan & kebutuhan kursi roda/relawan RT",
      href: "/sandbox",
      icon: Users,
    },
    {
      num: "03",
      title: "3 Pilar Mitigasi Spasial Inklusif",
      desc: "Pelajari cara kerja AI Sensor, verifikasi keluarga, dan perlindungan privasi",
      href: "#pilar-fitur",
      icon: ShieldCheck,
    },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          id="navigation-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Menu Navigasi Utama SIKAWAL"
          initial={{ opacity: 0, y: -32 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -32 }}
          transition={SPRING_TACTILE}
          className="fixed inset-0 z-50 bg-[#FAF9F6] text-[#111827] flex flex-col justify-between p-5 sm:p-10 lg:p-14 overflow-y-auto"
        >
          {/* Baris Atas Drawer */}
          <div className="max-w-[1380px] w-full mx-auto flex items-center justify-between border-b-2 border-[#111827] pb-5">
            <div>
              <span className="font-black text-2xl tracking-tight text-[#111827]">
                SI<span className="text-[#B91C1C]">KAWAL</span>
              </span>
              <p className="text-[18px] text-[#374151] font-medium">
                Sistem Kesiapsiagaan Warga Rentan &amp; Evakuasi Lokal
              </p>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              transition={SPRING_TACTILE}
              onClick={onClose}
              aria-label="Tutup menu navigasi (Tekan Escape)"
              className="inline-flex items-center gap-2 min-h-[52px] min-w-[52px] px-5 py-3 rounded-xl bg-[#111827] hover:bg-[#B91C1C] text-[#FAF9F6] text-[18px] font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#B91C1C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F6]"
            >
              <span>Tutup Menu</span>
              <X className="w-6 h-6" aria-hidden="true" />
            </motion.button>
          </div>

          {/* Daftar Menu Besar & Kartu Instruksi Relawan */}
          <div className="max-w-[1380px] w-full mx-auto my-auto py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <nav
              aria-label="Daftar halaman utama"
              className="lg:col-span-7 flex flex-col gap-4"
            >
              {menuLinks.map((item, idx) => {
                const IconComponent = item.icon;
                return (
                  <motion.div
                    key={item.num}
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      ...SPRING_TACTILE,
                      delay: 0.05 + idx * 0.06,
                    }}
                  >
                    <Link
                      href={item.href}
                      onClick={onClose}
                      className="group flex items-start justify-between gap-4 p-5 rounded-2xl border-2 border-[#111827]/15 hover:border-[#111827] bg-white hover:bg-[#111827] text-[#111827] hover:text-[#FAF9F6] transition-all min-h-[88px] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#B91C1C]"
                    >
                      <div className="flex items-start gap-4">
                        <span className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#FAF9F6] text-[#111827] font-mono font-black text-[18px] border border-[#111827]/20 flex-shrink-0">
                          {item.num}
                        </span>
                        <div>
                          <span className="text-xl sm:text-3xl font-black tracking-tight flex items-center gap-2">
                            <IconComponent
                              className="w-6 h-6 text-[#B91C1C] group-hover:text-[#FCA5A5] flex-shrink-0"
                              aria-hidden="true"
                            />
                            <span>{item.title}</span>
                          </span>
                          <p className="text-[18px] text-[#374151] group-hover:text-[#FAF9F6]/85 mt-1 leading-relaxed">
                            {item.desc}
                          </p>
                        </div>
                      </div>
                      <ArrowUpRight
                        className="w-7 h-7 flex-shrink-0 mt-1 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform"
                        aria-hidden="true"
                      />
                    </Link>
                  </motion.div>
                );
              })}
            </nav>

            {/* Kolom Kanan: Kartu Jaminan Privasi & Rumus Deterministik */}
            <div className="lg:col-span-5 flex flex-col gap-5">
              <div className="p-6 sm:p-8 rounded-2xl border-2 border-[#111827] bg-white shadow-md">
                <span className="inline-block px-3.5 py-1 rounded-full bg-[#B91C1C] text-white text-sm font-bold uppercase tracking-wider mb-3">
                  Standar Audit BNPB &amp; PUPR
                </span>
                <h3 className="text-2xl font-black text-[#111827]">
                  Privasi Terjaga, Evakuasi Tepat Sasaran
                </h3>
                <p className="text-[18px] text-[#374151] leading-relaxed mt-3">
                  SIKAWAL tidak pernah menyebarkan diagnosis penyakit warga.
                  Sistem menerjemahkan profil rumah menjadi instruksi tindakan
                  nyata bagi tim siaga RT:
                </p>
                <div className="mt-4 p-4 rounded-xl bg-[#FAF9F6] border-2 border-[#B91C1C] flex items-center justify-between">
                  <span className="text-[18px] font-black text-[#B91C1C]">
                    Wajib 2 Relawan + 1 Kursi Roda
                  </span>
                  <span className="text-sm font-mono font-bold bg-[#111827] text-white px-2.5 py-1 rounded">
                    PRIORITAS 1
                  </span>
                </div>
                <Link
                  href="/sandbox"
                  onClick={onClose}
                  className="mt-6 w-full inline-flex items-center justify-center gap-2 min-h-[54px] px-6 py-3.5 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[18px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#111827]"
                >
                  <span>Buka Sandbox Audit Sekarang</span>
                  <ArrowUpRight className="w-5 h-5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>

          {/* Footer Drawer */}
          <div className="max-w-[1380px] w-full mx-auto pt-5 border-t-2 border-[#111827]/15 flex flex-wrap items-center justify-between gap-4 text-[18px] text-[#374151] font-medium">
            <span>
              Standar Aksesibilitas WCAG 2.1 AAA • Kontras Tinggi • Ramah Lansia
            </span>
            <span className="font-mono font-bold text-[#111827]">
              Rumus Triase: S = 0.45V + 0.35H + 0.20C
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
