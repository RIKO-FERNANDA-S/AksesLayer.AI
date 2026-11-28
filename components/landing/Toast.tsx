// components/landing/Toast.tsx
"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";

const EASE_AWWWARDS = [0.16, 1, 0.3, 1] as const;

interface ToastProps {
  delayMs?: number;
  message?: string;
  actionText?: string;
  href?: string;
}

export function Toast({
  delayMs = 5000,
  message = "Simulasi audit rumah Anda sudah siap.",
  actionText = "Mulai Cek Sekarang →",
  href = "/sandbox",
}: ToastProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!dismissed) {
        setIsVisible(true);
      }
    }, delayMs);

    return () => clearTimeout(timer);
  }, [delayMs, dismissed]);

  const handleClose = () => {
    setIsVisible(false);
    setDismissed(true);
  };

  return (
    <AnimatePresence>
      {isVisible && !dismissed && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: 40, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.95 }}
          transition={{ duration: 0.45, ease: EASE_AWWWARDS }}
          className="fixed bottom-5 right-5 sm:bottom-8 sm:right-8 z-40 max-w-sm bg-[#12181a]/95 backdrop-blur-md border border-white/20 text-white p-4 rounded-2xl shadow-2xl flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <span className="w-2.5 h-2.5 rounded-full bg-[#3fb877] animate-ping flex-shrink-0" />
            <div className="text-xs">
              <p className="font-semibold text-white">{message}</p>
              <Link
                href={href}
                className="text-[#3fb877] hover:text-white font-bold underline transition-colors"
              >
                {actionText}
              </Link>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup notifikasi"
            className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-xs transition cursor-pointer flex-shrink-0"
          >
            ✕
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
