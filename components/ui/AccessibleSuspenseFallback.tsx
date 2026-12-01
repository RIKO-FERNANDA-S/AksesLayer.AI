// components/ui/AccessibleSuspenseFallback.tsx
import React from "react";
import { SikawalLogo } from "./SikawalLogo";

interface AccessibleSuspenseFallbackProps {
  title?: string;
  message: string;
}

/**
 * Fallback Loading Tenang & Kontras Tinggi sesuai DESIGN.md SIKAWAL:
 * - Permukaan terang #FBFBFB & kartu putih #FFFFFF
 * - Garis batas halus #E4E2F2 & placeholder lavender lembut #ECE8FF / #F1EEFF
 * - Hormati prefers-reduced-motion melalui motion-safe:animate-pulse
 */
export function AccessibleSuspenseFallback({
  title = "SIKAWAL",
  message,
}: AccessibleSuspenseFallbackProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="min-h-screen bg-[#FBFBFB] text-[#1C1A27]"
      style={{ fontFamily: 'var(--font-atkinson), system-ui, sans-serif' }}
    >
      <header className="bg-white border-b border-[#E4E2F2] px-4 sm:px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <SikawalLogo variant="compact" />
            <div>
              <span className="font-bold text-lg sm:text-xl text-[#1C1A27] block">
                {title}
              </span>
              <span className="text-sm text-[#474553] block">
                SIKAWAL &bull; Siaga &amp; Kawal Warga Rentan
              </span>
            </div>
          </div>
          <div className="hidden sm:block h-11 w-32 rounded-full bg-[#ECE8FF] motion-safe:animate-pulse" />
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="p-6 sm:p-7 rounded-[20px] border border-[#E4E2F2] bg-white">
          <p className="text-[18px] sm:text-[20px] font-bold text-[#1C1A27] leading-relaxed">
            {message}
          </p>
          <p className="text-[15px] text-[#474553] mt-1">
            Mohon tunggu sebentar, sedang menyiapkan data secara aman...
          </p>
        </div>

        <div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          aria-hidden="true"
        >
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-32 rounded-[20px] border border-[#E4E2F2] bg-white p-5 flex flex-col justify-between"
            >
              <div className="h-4 w-1/2 rounded-full bg-[#ECE8FF] motion-safe:animate-pulse" />
              <div className="h-8 w-1/3 rounded-full bg-[#F1EEFF] motion-safe:animate-pulse" />
            </div>
          ))}
        </div>

        <div
          aria-hidden="true"
          className="h-56 rounded-[20px] border border-[#E4E2F2] bg-white p-6 space-y-4"
        >
          <div className="h-5 w-1/3 rounded-full bg-[#ECE8FF] motion-safe:animate-pulse" />
          <div className="h-4 w-2/3 rounded-full bg-[#F1EEFF] motion-safe:animate-pulse" />
          <div className="h-24 w-full rounded-[16px] bg-[#F1EEFF] motion-safe:animate-pulse" />
        </div>
      </main>
    </div>
  );
}
