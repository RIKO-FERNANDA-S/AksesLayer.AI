// app/login/page.tsx
"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  KeyRound,
  Users,
  Building2,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  UserPlus,
} from "lucide-react";

type LoginRoleTab = "WARGA" | "RT" | "BPBD";

const LOCAL_STORAGE_CACHE_KEY = "kawal_ai_household_offline_cache_v2";

export default function UnifiedLoginPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<LoginRoleTab>("WARGA");

  // State Form Warga
  const [familyCode, setFamilyCode] = useState("KWL-8X9P2");
  const [pin, setPin] = useState("");
  const [requiresPin, setRequiresPin] = useState(false);

  // State Form Petugas RT / BPBD
  const [officialId, setOfficialId] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);

  const handleSelectTab = (tab: LoginRoleTab) => {
    setActiveTab(tab);
    setErrorMsg(null);
    setInfoNotice(null);
    if (tab === "RT") {
      setOfficialId("RT05-RW02");
      setPassword("rt05aman");
    } else if (tab === "BPBD") {
      setOfficialId("BPBD-SBY");
      setPassword("bpbdsby2026");
    }
  };

  const handleAutofillDemo = () => {
    setErrorMsg(null);
    if (activeTab === "WARGA") {
      setFamilyCode("KWL-8X9P2");
      setPin("");
      setInfoNotice(
        "Kode Rumah contoh KWL-8X9P2 telah diisi. Silakan tekan tombol Buka Catatan Rumah."
      );
    } else if (activeTab === "RT") {
      setOfficialId("RT05-RW02");
      setPassword("rt05aman");
      setInfoNotice(
        "Akun Demo Pengurus RT 05 / RW 02 telah diisi. Silakan tekan tombol Masuk Dasbor RT."
      );
    } else {
      setOfficialId("BPBD-SBY");
      setPassword("bpbdsby2026");
      setInfoNotice(
        "Akun Demo BPBD Kota Surabaya telah diisi. Silakan tekan tombol Masuk Dasbor BPBD."
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setInfoNotice(null);

    try {
      const payload =
        activeTab === "WARGA"
          ? {
              role: "WARGA",
              familyCode: familyCode.trim().toUpperCase(),
              pin: pin.trim() || undefined,
            }
          : {
              role: activeTab,
              officialId: officialId.trim().toUpperCase(),
              password,
            };

      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok || data.error) {
        setErrorMsg(data.error || "Gagal memverifikasi data masuk.");
        setLoading(false);
        return;
      }

      if (data.requiresPin) {
        setRequiresPin(true);
        setInfoNotice(data.message);
        setLoading(false);
        return;
      }

      if (activeTab === "WARGA" && data.household) {
        try {
          localStorage.setItem(
            LOCAL_STORAGE_CACHE_KEY,
            JSON.stringify({
              household: data.household,
              notes: data.notes || data.household.notes || [],
              latestAdvisory: data.latestAdvisory || null,
              deviceToken: data.deviceToken,
              updatedAt: new Date().toISOString(),
            })
          );
        } catch {
          // Ignore quota error
        }
      }

      router.push(data.redirectTo || "/sandbox");
      router.refresh();
    } catch {
      setErrorMsg("Terjadi kendala koneksi saat menghubungi server.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FBFBFB] text-[#151419] font-sans flex flex-col justify-between">
      {/* Top Header */}
      <header className="border-b border-[#262626] bg-white px-5 sm:px-8 py-4">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              aria-label="Kembali ke Beranda"
              className="inline-flex items-center justify-center min-h-[48px] min-w-[48px] rounded-xl border border-[#262626] bg-[#FBFBFB] hover:bg-[#151419] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-5 h-5" strokeWidth={1.75} />
            </Link>
            <div>
              <span className="font-black text-xl tracking-tight text-[#151419]">
                KAWAL<span className="text-[#F56E0F]">.AI</span> &bull; Masuk
                Sistem 3 Peran
              </span>
              <p className="text-sm text-[#6A7678]">
                Akses Warga (Kode Rumah), Pengurus RT, dan Koordinator BPBD
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl border border-[#262626] bg-[#FBFBFB] hover:bg-[#151419] text-[#151419] hover:text-white text-sm font-bold transition-colors"
            >
              <UserPlus className="w-4 h-4" strokeWidth={1.75} />
              <span>Daftar Baru</span>
            </Link>
            <Link
              href="/sandbox"
              className="inline-flex items-center min-h-[48px] px-4 py-2.5 rounded-xl bg-[#151419] text-white text-sm font-bold"
            >
              Langsung Cek Foto (Tanpa Login)
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-2xl w-full mx-auto px-5 py-10 my-auto">
        <section
          aria-labelledby="login-heading"
          className="bg-white rounded-2xl border border-[#262626] p-6 sm:p-8 space-y-6"
        >
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#F56E0F]">
              Pilih Peran Pengguna
            </span>
            <h1
              id="login-heading"
              className="text-2xl sm:text-3xl font-black text-[#151419] mt-1"
            >
              Masuk ke KAWAL.AI
            </h1>
            <p className="text-[18px] text-[#6A7678] mt-1 leading-relaxed">
              Pilih peran Anda di bawah ini untuk membuka catatan keselamatan
              rumah atau dasbor kesiapsiagaan wilayah.
            </p>
          </div>

          {/* 3-Role Tab Selector (>= 48px height, crisp 1px borders) */}
          <div
            role="tablist"
            aria-label="Pilih peran masuk"
            className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-1.5 rounded-2xl bg-[#FBFBFB] border border-[#262626]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "WARGA"}
              onClick={() => handleSelectTab("WARGA")}
              className={`min-h-[52px] px-4 py-2.5 rounded-xl font-bold text-base flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                activeTab === "WARGA"
                  ? "bg-[#151419] text-white"
                  : "text-[#151419] hover:bg-neutral-200/60"
              }`}
            >
              <KeyRound className="w-4 h-4" strokeWidth={1.75} />
              <span>1. Warga / Keluarga</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "RT"}
              onClick={() => handleSelectTab("RT")}
              className={`min-h-[52px] px-4 py-2.5 rounded-xl font-bold text-base flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                activeTab === "RT"
                  ? "bg-[#151419] text-white"
                  : "text-[#151419] hover:bg-neutral-200/60"
              }`}
            >
              <Users className="w-4 h-4" strokeWidth={1.75} />
              <span>2. Pengurus RT</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "BPBD"}
              onClick={() => handleSelectTab("BPBD")}
              className={`min-h-[52px] px-4 py-2.5 rounded-xl font-bold text-base flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                activeTab === "BPBD"
                  ? "bg-[#151419] text-white"
                  : "text-[#151419] hover:bg-neutral-200/60"
              }`}
            >
              <Building2 className="w-4 h-4" strokeWidth={1.75} />
              <span>3. Petugas BPBD</span>
            </button>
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

          {infoNotice && (
            <div
              role="status"
              className="p-4 rounded-xl border border-[#16A34A] bg-[#F0FDF4] text-[#151419] text-[18px] font-bold flex items-start gap-2.5"
            >
              <CheckCircle2
                className="w-6 h-6 text-[#16A34A] shrink-0 mt-0.5"
                strokeWidth={1.75}
              />
              <span>{infoNotice}</span>
            </div>
          )}

          {/* FORM LOGIN WARGA (KODE RUMAH + PIN 4 ANGKA) */}
          {activeTab === "WARGA" ? (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="login-family-code"
                  className="block text-[18px] font-bold text-[#151419] mb-2"
                >
                  Kode Rumah Keluarga (8 Karakter)
                </label>
                <input
                  id="login-family-code"
                  type="text"
                  required
                  value={familyCode}
                  onChange={(e) => setFamilyCode(e.target.value.toUpperCase())}
                  placeholder="Contoh: KWL-8X9P2"
                  className="w-full min-h-[54px] px-4 py-3 rounded-xl border border-[#262626] bg-[#FBFBFB] font-mono text-xl font-black uppercase text-[#151419] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
                />
                <p className="text-base text-[#6A7678] mt-1.5">
                  Tanpa email atau kata sandi rumit. Gunakan Kode Rumah yang
                  tertera di HP utama orang tua/keluarga Anda.
                </p>
              </div>

              {(requiresPin || pin.length > 0) && (
                <div>
                  <label
                    htmlFor="login-family-pin"
                    className="block text-[18px] font-bold text-[#151419] mb-2"
                  >
                    PIN 4 Angka Keluarga
                  </label>
                  <input
                    id="login-family-pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={pin}
                    onChange={(e) =>
                      setPin(e.target.value.replace(/\D/g, ""))
                    }
                    placeholder="Ketik 4 angka PIN..."
                    className="w-full min-h-[54px] px-4 py-3 rounded-xl border border-[#262626] bg-[#FBFBFB] font-mono text-xl font-black text-[#151419] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[56px] px-6 py-4 rounded-xl bg-[#F56E0F] hover:bg-[#D95D07] text-white text-[18px] font-bold transition-colors cursor-pointer"
              >
                {loading
                  ? "Memuat Catatan Rumah..."
                  : "Buka Catatan & Saran Rumah Ini →"}
              </button>
            </form>
          ) : (
            /* FORM LOGIN PETUGAS RT / BPBD */
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="login-official-id"
                  className="block text-[18px] font-bold text-[#151419] mb-2"
                >
                  {activeTab === "RT"
                    ? "ID Wilayah Pengurus RT / RW"
                    : "ID Instansi Koordinator BPBD"}
                </label>
                <input
                  id="login-official-id"
                  type="text"
                  required
                  value={officialId}
                  onChange={(e) => setOfficialId(e.target.value.toUpperCase())}
                  placeholder={
                    activeTab === "RT"
                      ? "Contoh: RT05-RW02"
                      : "Contoh: BPBD-SBY"
                  }
                  className="w-full min-h-[54px] px-4 py-3 rounded-xl border border-[#262626] bg-[#FBFBFB] font-mono text-xl font-black uppercase text-[#151419] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
                />
              </div>

              <div>
                <label
                  htmlFor="login-staff-password"
                  className="block text-[18px] font-bold text-[#151419] mb-2"
                >
                  Kata Sandi Petugas
                </label>
                <input
                  id="login-staff-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi petugas..."
                  className="w-full min-h-[54px] px-4 py-3 rounded-xl border border-[#262626] bg-[#FBFBFB] text-[18px] text-[#151419] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[56px] px-6 py-4 rounded-xl bg-[#F56E0F] hover:bg-[#D95D07] text-white text-[18px] font-bold transition-colors cursor-pointer"
              >
                {loading
                  ? "Memverifikasi Akun Petugas..."
                  : activeTab === "RT"
                  ? "Masuk Dasbor Siaga RT →"
                  : "Masuk Dasbor Analitik BPBD →"}
              </button>
            </form>
          )}

          {/* Tombol Isi Cepat Akun Demo & Navigasi ke Register */}
          <div className="pt-5 border-t border-[#E4E4E7] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleAutofillDemo}
              className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#262626] bg-[#FBFBFB] hover:bg-[#151419] text-[#151419] hover:text-white text-sm font-bold transition-colors cursor-pointer"
            >
              {activeTab === "WARGA"
                ? "Isi Contoh Kode Rumah (KWL-8X9P2)"
                : activeTab === "RT"
                ? "Isi Akun Demo RT (RT05-RW02)"
                : "Isi Akun Demo BPBD (BPBD-SBY)"}
            </button>

            <Link
              href="/register"
              className="min-h-[48px] px-4 py-2.5 rounded-xl text-base font-bold text-[#F56E0F] hover:underline inline-flex items-center justify-center"
            >
              Belum punya Kode Rumah / Akun? Daftar di sini &rarr;
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E4E4E7] py-4 px-5 text-center text-sm text-[#6A7678]">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <ShieldCheck className="w-4 h-4 text-[#16A34A]" />
          <span>
            KAWAL.AI &bull; Terlindungi Enkripsi Sesi &amp; Pembatasan Percobaan
            PIN (Rate Limit 15 Menit)
          </span>
        </span>
      </footer>
    </div>
  );
}
