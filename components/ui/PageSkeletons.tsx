// components/ui/PageSkeletons.tsx
import React from "react";
import { SikawalLogo } from "./SikawalLogo";

function Bar({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-full bg-[#ECE8FF] motion-safe:animate-pulse ${className}`}
    />
  );
}

function Block({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-[16px] bg-[#F1EEFF] motion-safe:animate-pulse ${className}`}
    />
  );
}

/**
 * Skeleton untuk halaman /login (1 kolom di HP max-w-[420px], 2 kolom di Desktop max-w-[1040px])
 */
export function LoginSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="min-h-screen flex flex-col text-[#1C1A27]"
      style={{
        fontFamily: 'var(--font-atkinson), system-ui, sans-serif',
        background: "linear-gradient(#ECE8FF 0%, #FBFBFB 240px, #FBFBFB 100%)",
      }}
    >
      <span className="sr-only">Memuat halaman masuk SIKAWAL...</span>

      <header className="bg-[#FBFBFB] border-b border-[#E4E2F2]">
        <div className="max-w-[460px] lg:max-w-[1040px] mx-auto px-5 lg:px-6 h-[76px] flex items-center justify-between gap-3">
          <SikawalLogo variant="horizontal" showSubtitle={true} />
          <Bar className="h-12 w-32" />
        </div>
      </header>

      <main className="flex-1 w-full max-w-[420px] lg:max-w-[1040px] mx-auto px-5 lg:px-6 py-8 lg:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Panel Kiri Desktop */}
          <div className="hidden lg:flex lg:col-span-5 flex-col gap-5 pt-2">
            <Bar className="h-8 w-40" />
            <div className="space-y-2.5">
              <Bar className="h-9 w-5/6" />
              <Bar className="h-9 w-2/3" />
            </div>
            <Bar className="h-5 w-full" />
            <div className="space-y-4 pt-2">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="p-4 rounded-[20px] bg-white border border-[#E4E2F2] flex items-start gap-3.5"
                >
                  <div className="w-11 h-11 rounded-full bg-[#ECE8FF] shrink-0 motion-safe:animate-pulse" />
                  <div className="flex-1 space-y-2 pt-1">
                    <Bar className="h-4 w-1/2" />
                    <Bar className="h-3.5 w-5/6" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Kolom Kanan Form Login + Demo */}
          <div className="lg:col-span-7 w-full lg:max-w-[520px] lg:ml-auto space-y-6">
            <div className="bg-white rounded-[24px] border border-[#E4E2F2] p-6 sm:p-8 space-y-6">
              <div className="space-y-2">
                <Bar className="h-8 w-52" />
                <Bar className="h-5 w-64" />
              </div>

              {/* 2 Tab Pill */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-[#F1EEFF] border border-[#E4E2F2]">
                <div className="h-14 rounded-full bg-[#DDD6FF] motion-safe:animate-pulse" />
                <div className="h-14 rounded-full bg-white/70" />
              </div>

              {/* 2 Input + CTA */}
              <div className="space-y-5">
                <div className="space-y-2">
                  <Bar className="h-5 w-48" />
                  <Block className="h-14 w-full" />
                </div>
                <div className="space-y-2">
                  <Bar className="h-5 w-44" />
                  <div className="flex gap-2">
                    <Block className="h-14 flex-1" />
                    <Block className="h-14 w-24" />
                  </div>
                </div>
                <Bar className="h-14 w-full" />
              </div>
            </div>

            {/* Kotak Mode Demo Cepat */}
            <div className="rounded-[20px] border-2 border-dashed border-[#C9C4D5] bg-[#F1EEFF]/60 p-5 space-y-3">
              <Bar className="h-4 w-36" />
              <Bar className="h-12 w-full bg-white" />
              <Bar className="h-12 w-full bg-white" />
              <Bar className="h-12 w-full bg-white" />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

/**
 * Skeleton untuk halaman /register (Header solid + kartu max-w-[680px])
 */
export function RegisterSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="min-h-screen flex flex-col text-[#1C1A27]"
      style={{
        fontFamily: 'var(--font-atkinson), system-ui, sans-serif',
        background: "linear-gradient(#ECE8FF 0%, #FBFBFB 240px, #FBFBFB 100%)",
      }}
    >
      <span className="sr-only">Memuat halaman pendaftaran SIKAWAL...</span>

      <header className="bg-[#FBFBFB] border-b border-[#E4E2F2]">
        <div className="max-w-[760px] mx-auto px-5 h-[76px] flex items-center justify-between gap-4">
          <SikawalLogo variant="horizontal" showSubtitle={true} />
          <Bar className="h-12 w-24" />
        </div>
      </header>

      <main className="flex-1 w-full max-w-[680px] mx-auto px-5 py-8 sm:py-12">
        <div className="bg-white rounded-[24px] border border-[#E4E2F2] p-6 sm:p-9 space-y-6">
          <div className="space-y-2.5">
            <Bar className="h-7 w-40 bg-[#ECF7EE]" />
            <Bar className="h-9 w-48" />
            <Bar className="h-5 w-4/5" />
          </div>

          <div className="grid grid-cols-2 gap-2 p-1.5 rounded-full bg-[#F1EEFF] border border-[#E4E2F2]">
            <div className="h-12 rounded-full bg-[#DDD6FF] motion-safe:animate-pulse" />
            <div className="h-12 rounded-full bg-white/70" />
          </div>

          <div className="space-y-5">
            <div className="space-y-2">
              <Bar className="h-5 w-36" />
              <Block className="h-[52px] w-full" />
            </div>
            <div className="space-y-2">
              <Bar className="h-5 w-28" />
              <Block className="h-[52px] w-full" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Block className="h-[52px] w-full" />
              <Block className="h-[52px] w-full" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Block className="h-14 w-full" />
              <Block className="h-14 w-full" />
              <Block className="h-14 w-full" />
              <Block className="h-14 w-full" />
            </div>
            <div className="grid grid-cols-4 gap-3">
              <Block className="h-[52px]" />
              <Block className="h-[52px]" />
              <Block className="h-[52px]" />
              <Block className="h-[52px]" />
            </div>
            <Bar className="h-14 w-full" />
          </div>
        </div>
      </main>
    </div>
  );
}

export type DashboardSkeletonVariant =
  | "overview"
  | "map"
  | "list"
  | "form"
  | "analytics";

/**
 * Skeleton konten dalam dashboard (bisa dipakai di dalam DashboardLayout maupun Suspense shell)
 */
export function DashboardContentSkeleton({
  variant = "overview",
}: {
  variant?: DashboardSkeletonVariant;
}) {
  if (variant === "map") {
    return (
      <div className="bg-white rounded-[20px] border border-[#E4E2F2] p-5 sm:p-6 space-y-4">
        <div className="space-y-2">
          <Bar className="h-6 w-64" />
          <Bar className="h-4 w-80 max-w-full" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Bar className="h-11 w-24" />
          <Bar className="h-11 w-36" />
          <Bar className="h-11 w-44" />
          <Bar className="h-11 w-36" />
        </div>
        <Block className="w-full h-[360px] sm:h-[420px] lg:h-[520px] rounded-[20px]" />
      </div>
    );
  }

  if (variant === "list") {
    return (
      <div className="bg-white rounded-[20px] border border-[#E4E2F2] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <Bar className="h-6 w-56" />
          <Bar className="h-8 w-24" />
        </div>
        <div className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="p-4 rounded-[16px] border border-[#E4E2F2] bg-[#FBFBFB] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-2 flex-1">
                <div className="flex gap-2">
                  <Bar className="h-6 w-28" />
                  <Bar className="h-6 w-24" />
                </div>
                <Bar className="h-5 w-3/4" />
                <Bar className="h-4 w-1/2" />
              </div>
              <Bar className="h-11 w-32 shrink-0" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (variant === "form") {
    return (
      <div className="max-w-[760px] bg-white rounded-[20px] border border-[#E4E2F2] p-5 sm:p-6 space-y-4">
        <Bar className="h-6 w-56" />
        <Bar className="h-9 w-72 max-w-full bg-[#ECF7EE]" />
        <Block className="h-36 w-full" />
        <Bar className="h-13 w-52" />
      </div>
    );
  }

  if (variant === "analytics") {
    return (
      <div className="bg-white rounded-[20px] border border-[#E4E2F2] p-5 sm:p-6 space-y-5">
        <div className="space-y-2">
          <Bar className="h-6 w-72 max-w-full" />
          <Bar className="h-4 w-96 max-w-full" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Block className="h-36 w-full" />
          <Block className="h-36 w-full" />
        </div>
        <div className="space-y-3">
          <Bar className="h-4 w-full" />
          <Bar className="h-4 w-5/6" />
          <Bar className="h-4 w-2/3" />
        </div>
      </div>
    );
  }

  /* overview */
  return (
    <div className="space-y-6">
      {/* 4 Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="bg-white rounded-[20px] border border-[#E4E2F2] p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <Bar className="h-4 w-28" />
              <div className="w-10 h-10 rounded-[12px] bg-[#F1EEFF] motion-safe:animate-pulse" />
            </div>
            <Bar className="h-9 w-20" />
            <Bar className="h-6 w-32" />
          </div>
        ))}
      </div>

      {/* Middle 12-Col Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 bg-white rounded-[20px] border border-[#E4E2F2] p-5 sm:p-6 space-y-4">
          <Bar className="h-6 w-56" />
          <Block className="h-16 w-full" />
          <Block className="h-14 w-full" />
          <Block className="h-14 w-full" />
        </div>
        <div className="xl:col-span-5 bg-white rounded-[20px] border border-[#E4E2F2] p-5 sm:p-6 space-y-3">
          <Bar className="h-6 w-44" />
          <Block className="h-16 w-full" />
          <Block className="h-16 w-full" />
          <Block className="h-16 w-full" />
        </div>
      </div>

      {/* Bottom 2 Side-by-Side Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-[20px] border border-[#E4E2F2] p-5 sm:p-6 space-y-3">
          <Bar className="h-6 w-48" />
          <Block className="h-14 w-full" />
          <Block className="h-14 w-full" />
        </div>
        <div className="bg-white rounded-[20px] border border-[#E4E2F2] p-5 sm:p-6 space-y-3">
          <Bar className="h-6 w-48" />
          <Block className="h-24 w-full" />
        </div>
      </div>
    </div>
  );
}

/**
 * Full-page SaaS Dashboard Shell Skeleton (Sidebar kiri + Topbar + Header + Content Skeleton)
 */
export function DashboardShellSkeleton({
  title = "Memuat Dashboard SIKAWAL...",
  variant = "overview",
  navCount = 4,
}: {
  title?: string;
  variant?: DashboardSkeletonVariant;
  navCount?: number;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="min-h-screen flex bg-[#FBFBFB] text-[#1C1A27]"
      style={{ fontFamily: 'var(--font-atkinson), system-ui, sans-serif' }}
    >
      <span className="sr-only">{title}</span>

      {/* Sidebar Skeleton (Desktop) */}
      <aside
        aria-hidden="true"
        className="hidden lg:flex flex-col shrink-0 w-[248px] h-screen sticky top-0 bg-white border-r border-[#E4E2F2]"
      >
        <div className="h-[76px] border-b border-[#E4E2F2] px-5 flex items-center">
          <SikawalLogo variant="horizontal" showSubtitle={false} />
        </div>
        <div className="flex-1 p-3.5 space-y-2">
          {Array.from({ length: navCount }).map((_, idx) => (
            <Block
              key={idx}
              className={`h-12 w-full rounded-[14px] ${
                idx === 0 ? "bg-[#DDD6FF]" : ""
              }`}
            />
          ))}
        </div>
        <div className="p-3.5 border-t border-[#E4E2F2]">
          <Block className="h-12 w-full rounded-[14px]" />
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar Skeleton */}
        <header className="h-[76px] bg-white border-b border-[#E4E2F2] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 max-w-[460px]">
            <div className="lg:hidden w-12 h-12 rounded-[14px] bg-[#F1EEFF] shrink-0 motion-safe:animate-pulse" />
            <Bar className="h-12 flex-1" />
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Bar className="hidden md:block h-9 w-36 bg-[#ECF7EE]" />
            <Bar className="h-12 w-12 sm:w-40" />
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-6">
          {/* Header Konten */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <Bar className="h-8 w-64 sm:w-80" />
              <Bar className="h-5 w-72 sm:w-96 max-w-full" />
            </div>
            <Bar className="h-12 w-48" />
          </div>

          <DashboardContentSkeleton variant={variant} />
        </main>
      </div>
    </div>
  );
}
