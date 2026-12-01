// components/ui/AccessibleSuspenseFallback.tsx
import React from "react";

interface AccessibleSuspenseFallbackProps {
  title?: string;
  message: string;
}

/**
 * Fallback Loading Tenang & Kontras Tinggi sesuai DESIGN.md:
 * - Permukaan datar #FBFBFB (Snow) & kartu putih #FFFFFF
 * - Teks pekat #151419 (Dark Void) >= 18px
 * - Garis batas tegas 1px solid #262626
 * - Tanpa gradasi, tanpa glassmorphism, tanpa animasi mencolok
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
      className="min-h-screen bg-[#FBFBFB] text-[#151419] font-sans"
    >
      {/* Header Skeleton Bar */}
      <header className="bg-white border-b border-[#262626] px-4 sm:px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl border border-[#262626] bg-[#FBFBFB]" />
            <div>
              <span className="font-black text-lg sm:text-xl tracking-tight text-[#151419] block">
                {title}
              </span>
              <span className="text-sm text-[#6A7678] block">
                SIKAWAL &bull; Sistem Kesiapsiagaan Warga Rentan &amp; Evakuasi Lokal
              </span>
            </div>
          </div>
          <div className="hidden sm:block h-12 w-36 rounded-xl border border-[#262626] bg-[#FBFBFB]" />
        </div>
      </header>

      {/* Main Accessible Status Message & Flat 1px Placeholder Cards */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="p-6 sm:p-8 rounded-2xl border border-[#262626] bg-white">
          <p className="text-[18px] sm:text-[20px] font-bold text-[#151419] leading-relaxed">
            {message}
          </p>
          <p className="text-base text-[#6A7678] mt-1">
            Mohon tunggu sebentar, sedang menyiapkan data secara aman...
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4" aria-hidden="true">
          <div className="h-32 rounded-2xl border border-[#262626] bg-white p-5 flex flex-col justify-between">
            <div className="h-4 w-1/2 rounded bg-[#E4E4E7]" />
            <div className="h-8 w-1/3 rounded bg-[#FBFBFB] border border-[#262626]/20" />
          </div>
          <div className="h-32 rounded-2xl border border-[#262626] bg-white p-5 flex flex-col justify-between">
            <div className="h-4 w-1/2 rounded bg-[#E4E4E7]" />
            <div className="h-8 w-1/3 rounded bg-[#FBFBFB] border border-[#262626]/20" />
          </div>
          <div className="h-32 rounded-2xl border border-[#262626] bg-white p-5 flex flex-col justify-between">
            <div className="h-4 w-1/2 rounded bg-[#E4E4E7]" />
            <div className="h-8 w-1/3 rounded bg-[#FBFBFB] border border-[#262626]/20" />
          </div>
        </div>

        <div
          aria-hidden="true"
          className="h-56 rounded-2xl border border-[#262626] bg-white p-6 space-y-4"
        >
          <div className="h-5 w-1/3 rounded bg-[#E4E4E7]" />
          <div className="h-4 w-2/3 rounded bg-[#FBFBFB] border border-[#262626]/15" />
          <div className="h-20 w-full rounded-xl bg-[#FBFBFB] border border-[#262626]/20" />
        </div>
      </main>
    </div>
  );
}
