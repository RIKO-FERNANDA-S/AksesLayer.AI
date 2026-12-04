// app/petugas/login/page.tsx
"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { saveLocalSession, type LocalSessionRole } from "@/lib/local-session";
import {
  ShieldAlert,
  KeyRound,
  Building2,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

export default function StaffLoginPage() {
  const router = useRouter();
  const [officialId, setOfficialId] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [autofillNotice, setAutofillNotice] = useState<string | null>(null);

  const handleAutofillRT = () => {
    setOfficialId("RT05-RW02");
    setPassword("rt05aman");
    setErrorMsg(null);
    setAutofillNotice(
      "Akun Demo Pengurus RT 05 / RW 02 terisi. Silakan tekan tombol Masuk Dasbor Petugas."
    );
  };

  const handleAutofillBPBD = () => {
    setOfficialId("BPBD-SBY");
    setPassword("bpbdsby2026");
    setErrorMsg(null);
    setAutofillNotice(
      "Akun Demo BPBD Kota Surabaya terisi. Silakan tekan tombol Masuk Dasbor Petugas."
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/auth/staff-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ officialId, password }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        setErrorMsg(
          data.error || "ID Instansi atau Kata Sandi Petugas tidak sesuai."
        );
        setLoading(false);
        return;
      }

      const targetRedirect = data.redirectTo || "/dashboard/rt";
      const detectedRole: LocalSessionRole =
        targetRedirect.includes("bpbd") ? "BPBD" : "RT";
      saveLocalSession(detectedRole, targetRedirect);

      router.push(targetRedirect);
      router.refresh();
    } catch {
      setErrorMsg("Terjadi kendala koneksi saat memverifikasi akun petugas.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FBFBFB] text-[#151419] font-sans flex flex-col justify-between">
      {/* Header Bar */}
      <header className="border-b border-[#262626] bg-white px-5 sm:px-8 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/sandbox"
              aria-label="Kembali ke Mode Warga"
              className="inline-flex items-center justify-center min-h-[48px] min-w-[48px] rounded-xl border border-[#262626] bg-[#FBFBFB] hover:bg-[#151419] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-5 h-5" strokeWidth={1.75} />
            </Link>
            <div>
              <span className="font-black text-xl tracking-tight text-[#151419]">
                SI<span className="text-[#F56E0F]">KAWAL</span> &bull; Portal
                Resmi Petugas
              </span>
              <p className="text-sm text-[#6A7678]">
                Sistem Kesiapsiagaan Warga Rentan &amp; Evakuasi Lokal
              </p>
            </div>
          </div>

          <Link
            href="/sandbox"
            className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#262626] bg-[#FBFBFB] hover:bg-[#151419] text-[#151419] hover:text-white text-sm font-bold inline-flex items-center transition-colors"
          >
            Mode Warga (Tanpa Login)
          </Link>
        </div>
      </header>

      {/* Main Login Card */}
      <main className="max-w-xl w-full mx-auto px-5 py-12 my-auto">
        <section
          aria-labelledby="staff-login-heading"
          className="bg-white rounded-2xl border border-[#262626] p-6 sm:p-8 space-y-6"
        >
          <div className="flex items-start gap-3.5 border-b border-[#E4E4E7] pb-5">
            <span className="w-12 h-12 rounded-xl bg-[#151419] text-white flex items-center justify-center shrink-0">
              <ShieldAlert className="w-6 h-6" strokeWidth={1.75} />
            </span>
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#F56E0F]">
                Otorisasi Berbasis Wilayah (RBAC)
              </span>
              <h1
                id="staff-login-heading"
                className="text-2xl font-black text-[#151419] mt-0.5"
              >
                Masuk Dasbor Petugas RT / BPBD
              </h1>
              <p className="text-[18px] text-[#6A7678] mt-1 leading-relaxed">
                Demi melindungi privasi warga rentan, hanya petugas berwenang
                yang dapat mengakses kesiapsiagaan logistik wilayah.
              </p>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-4 rounded-xl border border-[#DC2626] bg-[#FEF2F2] text-[#991B1B] text-[18px] font-bold flex items-start gap-3"
            >
              <AlertTriangle
                className="w-6 h-6 text-[#DC2626] shrink-0 mt-0.5"
                strokeWidth={1.75}
              />
              <span>{errorMsg}</span>
            </div>
          )}

          {autofillNotice && (
            <div
              role="status"
              className="p-4 rounded-xl border border-[#16A34A] bg-[#F0FDF4] text-[#151419] text-base font-bold flex items-start gap-2.5"
            >
              <CheckCircle2
                className="w-5 h-5 text-[#16A34A] shrink-0 mt-0.5"
                strokeWidth={1.75}
              />
              <span>{autofillNotice}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="input-official-id"
                className="block text-[18px] font-bold text-[#151419] mb-2"
              >
                ID Wilayah / Instansi
              </label>
              <div className="relative">
                <input
                  id="input-official-id"
                  type="text"
                  required
                  value={officialId}
                  onChange={(e) => setOfficialId(e.target.value.toUpperCase())}
                  placeholder="Contoh: RT05-RW02 atau BPBD-SBY"
                  className="w-full min-h-[52px] px-4 py-3 rounded-xl border border-[#262626] bg-[#FBFBFB] font-mono text-[18px] font-bold uppercase text-[#151419] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="input-staff-password"
                className="block text-[18px] font-bold text-[#151419] mb-2"
              >
                Kata Sandi Petugas
              </label>
              <input
                id="input-staff-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi petugas..."
                className="w-full min-h-[52px] px-4 py-3 rounded-xl border border-[#262626] bg-[#FBFBFB] text-[18px] text-[#151419] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[54px] px-6 py-3.5 rounded-xl bg-[#F56E0F] hover:bg-[#D95D07] text-white text-[18px] font-bold transition-colors cursor-pointer"
            >
              {loading
                ? "Memverifikasi Otorisasi Petugas..."
                : "Masuk Dasbor Petugas →"}
            </button>
          </form>

          {/* 1-Click Demo Autofill Buttons untuk Live Demo / Video Walkthrough */}
          <div className="pt-5 border-t border-[#E4E4E7] space-y-3">
            <span className="block text-sm font-bold uppercase tracking-wider text-[#6A7678]">
              Akses Cepat Demonstrasi &amp; Pengujian Juri:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleAutofillRT}
                className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#262626] bg-[#FBFBFB] hover:bg-[#151419] text-[#151419] hover:text-white text-sm font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <KeyRound className="w-4 h-4 text-[#F56E0F]" strokeWidth={1.75} />
                <span>Isi Akun Demo RT (RT05-RW02)</span>
              </button>

              <button
                type="button"
                onClick={handleAutofillBPBD}
                className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#262626] bg-[#FBFBFB] hover:bg-[#151419] text-[#151419] hover:text-white text-sm font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Building2 className="w-4 h-4 text-[#16A34A]" strokeWidth={1.75} />
                <span>Isi Akun Demo BPBD (BPBD-SBY)</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E4E4E7] py-4 px-5 text-center text-sm text-[#6A7678]">
        SIKAWAL &bull; Prinsip Privacy-by-Design: Petugas RT &amp; BPBD tidak
        pernah dapat melihat foto kamar atau catatan pribadi warga.
      </footer>
    </div>
  );
}
