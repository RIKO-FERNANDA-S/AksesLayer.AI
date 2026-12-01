// app/laporan/kelurahan/[token]/page.tsx
import React, { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { householdRepository } from "@/lib/prisma";
import { AccessibleSuspenseFallback } from "@/components/ui/AccessibleSuspenseFallback";
import { KelurahanReportClient } from "./KelurahanReportClient";
import { AlertTriangle, ArrowLeft } from "lucide-react";

async function KelurahanReportContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ token: string }>;
}) {
  await connection();
  const { token } = await paramsPromise;
  const result = await householdRepository.getKelurahanReportByToken(token);

  if (result.status === "NOT_FOUND") {
    return (
      <div className="min-h-screen bg-[#FBFBFB] text-[#151419] flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-[#262626] rounded-2xl p-8 space-y-4">
          <div className="flex items-center gap-3 text-[#DC2626]">
            <AlertTriangle className="w-8 h-8 shrink-0" />
            <h1 className="text-2xl font-black text-[#151419]">
              Tautan Laporan Tidak Ditemukan
            </h1>
          </div>
          <p className="text-[18px] text-[#6A7678] leading-relaxed">
            Tautan laporan kesiapsiagaan Kelurahan yang Anda buka tidak terdaftar.
            Silakan minta Pengurus RT mengirimkan tautan laporan terbaru melalui
            WhatsApp.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#151419] text-white text-[18px] font-bold"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>Kembali ke Beranda SIKAWAL</span>
          </Link>
        </div>
      </div>
    );
  }

  if (result.status === "EXPIRED") {
    return (
      <div className="min-h-screen bg-[#FBFBFB] text-[#151419] flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-[#262626] rounded-2xl p-8 space-y-4">
          <div className="flex items-center gap-3 text-[#F56E0F]">
            <AlertTriangle className="w-8 h-8 shrink-0" />
            <h1 className="text-2xl font-black text-[#151419]">
              Masa Berlaku Tautan (7 Hari) Telah Berakhir
            </h1>
          </div>
          <p className="text-[18px] text-[#6A7678] leading-relaxed">
            Demi keamanan data kesiapsiagaan warga{" "}
            <strong className="text-[#151419]">
              {result.link.kelurahanName}
            </strong>
            , setiap tautan laporan hanya berlaku selama 7 hari. Silakan minta
            Pengurus RT menerbitkan tautan baru.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#151419] text-white text-[18px] font-bold"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>Kembali ke Beranda SIKAWAL</span>
          </Link>
        </div>
      </div>
    );
  }

  return <KelurahanReportClient report={result.report} />;
}

export default function KelurahanReportPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense
      fallback={
        <AccessibleSuspenseFallback
          title="Laporan Resmi Kelurahan — SIKAWAL"
          message="Memvalidasi tautan dan menyiapkan rekap kesiapsiagaan lintas-RT..."
        />
      }
    >
      <KelurahanReportContent paramsPromise={params} />
    </Suspense>
  );
}
