// app/login/LoginClient.tsx
"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { SikawalLogo } from "@/components/ui/SikawalLogo";
import {
  clearLocalSession,
  getFamilyPinHint,
  readLocalSession,
  saveFamilyPinHint,
  saveLocalSession,
  type LocalSessionRole,
} from "@/lib/local-session";

type LoginTab = "WARGA" | "PETUGAS";

const LOCAL_STORAGE_CACHE_KEY = "kawal_ai_household_offline_cache_v2";

function MaterialIcon({
  name,
  className = "",
}: {
  name: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block align-middle leading-none select-none ${className}`}
      style={{
        fontFamily: '"Material Symbols Outlined"',
        fontWeight: 400,
        fontStyle: "normal",
        fontFeatureSettings: '"liga"',
      }}
    >
      {name}
    </span>
  );
}

function LoginMagicLinkHandler({
  onDetected,
}: {
  onDetected: (params: { kode: string; pin: string }) => void;
}) {
  const searchParams = useSearchParams();
  const handledRef = useRef(false);

  const rawKode = searchParams.get("kode")?.trim() || "";
  const rawPin = searchParams.get("pin")?.trim() || "";

  useEffect(() => {
    if (!rawKode || handledRef.current) return;
    handledRef.current = true;
    onDetected({ kode: rawKode.toUpperCase(), pin: rawPin });
  }, [rawKode, rawPin, onDetected]);

  return null;
}

export function LoginClient() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<LoginTab>("WARGA");

  // Tab 1: Warga / Keluarga
  const [wargaIdentifier, setWargaIdentifier] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);

  // Tab 2: Petugas RT / BPBD
  const [officialId, setOfficialId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [restoringSession, setRestoringSession] = useState(false);
  const [magicLinkBanner, setMagicLinkBanner] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get("kode")?.trim()) {
        return;
      }
    }

    const savedSession = readLocalSession();
    if (!savedSession) return;

    const isOffline =
      typeof navigator !== "undefined" && navigator.onLine === false;

    if (isOffline) {
      Promise.resolve().then(() => setRestoringSession(true));
      window.location.replace(savedSession.redirectTo);
      return;
    }

    if (savedSession.role === "WARGA") {
      Promise.resolve().then(() => setRestoringSession(true));
      router.replace(savedSession.redirectTo);
      return;
    }

    // Jika online tetapi cookie petugas belum ada/kedaluwarsa, bersihkan penanda sesi staf lokal agar tidak memicu loop redirect
    clearLocalSession();
  }, [router]);

  const handleSelectTab = (tab: LoginTab) => {
    setActiveTab(tab);
    setErrorMsg(null);
  };

  const executeLogin = useCallback(
    async (
      payload:
        | { role: "WARGA"; familyCode: string; pin?: string }
        | { role: "PETUGAS"; officialId: string; password: string }
    ): Promise<boolean> => {
      setLoading(true);
      setErrorMsg(null);

      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = await res.json();

        if (!res.ok || data.error) {
          if (res.status === 429 || data.locked) {
            setErrorMsg(
              "Terlalu banyak percobaan gagal. Silakan tunggu 15 menit lalu coba lagi."
            );
          } else if (payload.role === "WARGA") {
            setErrorMsg(data.error || "PIN atau Kode Rumah belum cocok.");
          } else {
            setErrorMsg(
              data.error || "ID Wilayah / Instansi atau Kata Sandi belum cocok."
            );
          }
          setLoading(false);
          return false;
        }

        if (data.requiresPin) {
          setErrorMsg(
            "Rumah ini memakai PIN Keluarga. Silakan isi PIN di kolom bawah lalu tekan masuk lagi."
          );
          setLoading(false);
          return false;
        }

        const targetRedirect =
          data.redirectTo ||
          (data.role === "RT"
            ? "/dashboard/rt"
            : data.role === "BPBD"
              ? "/dashboard/bpbd"
              : "/warga");

        if (payload.role === "WARGA" && data.household) {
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
            // Ignore storage quota error
          }
          saveLocalSession("WARGA", targetRedirect);
          saveFamilyPinHint(data.household.familyCode, payload.pin);
        } else if (data.role === "RT" || data.role === "BPBD") {
          saveLocalSession(data.role as LocalSessionRole, targetRedirect);
        }

        router.push(targetRedirect);
        router.refresh();
        return true;
      } catch {
        setErrorMsg("Kendala koneksi ke server. Silakan coba beberapa saat lagi.");
        setLoading(false);
        return false;
      }
    },
    [router]
  );

  const handleMagicLinkInvite = useCallback(
    async ({ kode, pin: invitePin }: { kode: string; pin: string }) => {
      const cleanKode = kode.trim().toUpperCase();
      const cleanPin = invitePin.trim();

      setActiveTab("WARGA");
      setWargaIdentifier(cleanKode);
      setPin(cleanPin);
      setErrorMsg(null);
      setMagicLinkBanner(
        "Kode keluarga terdeteksi dari tautan undangan. Sedang masuk..."
      );

      // Bersihkan parameter kode & pin dari address bar agar tidak tertinggal di riwayat URL
      if (typeof window !== "undefined") {
        window.history.replaceState({}, "", "/login");
      }

      const isOffline =
        typeof navigator !== "undefined" && navigator.onLine === false;

      if (isOffline) {
        try {
          const raw = window.localStorage.getItem(LOCAL_STORAGE_CACHE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as {
              household?: { familyCode?: string; hasPin?: boolean };
            };
            const cachedCode = parsed?.household?.familyCode?.trim().toUpperCase();
            if (cachedCode && cachedCode === cleanKode) {
              const savedPinHint = getFamilyPinHint(cleanKode);
              const needsPin = Boolean(parsed.household?.hasPin);
              if (!needsPin || (cleanPin && savedPinHint === cleanPin)) {
                saveLocalSession("WARGA", "/warga");
                if (cleanPin) saveFamilyPinHint(cleanKode, cleanPin);
                window.location.replace("/warga");
                return;
              }
            }
          }
        } catch {
          // Ignore malformed offline cache
        }

        setMagicLinkBanner(null);
        setErrorMsg(
          "Perangkat sedang offline dan sesi keluarga ini belum tersimpan di perangkat. Kode & PIN sudah terisi—sambungkan internet lalu ketuk Masuk."
        );
        return;
      }

      const ok = await executeLogin({
        role: "WARGA",
        familyCode: cleanKode,
        pin: cleanPin || undefined,
      });

      if (!ok) {
        setMagicLinkBanner(null);
      }
    },
    [executeLogin]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (activeTab === "WARGA") {
      let resolvedCode = wargaIdentifier.trim().toUpperCase();

      // Jika warga memasukkan nomor HP yang pernah disimpan di perangkat ini, cocokkan otomatis ke Kode Rumah lokal
      if (/^[0-9+\s-]{8,}$/.test(wargaIdentifier.trim())) {
        try {
          const raw = localStorage.getItem(LOCAL_STORAGE_CACHE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            const savedPhone = String(parsed?.household?.phoneNumber || "").replace(
              /\D/g,
              ""
            );
            const enteredPhone = wargaIdentifier.replace(/\D/g, "");
            if (savedPhone && savedPhone === enteredPhone && parsed?.household?.familyCode) {
              resolvedCode = String(parsed.household.familyCode).toUpperCase();
            }
          }
        } catch {
          // Ignore parse errors
        }
      }

      await executeLogin({
        role: "WARGA",
        familyCode: resolvedCode,
        pin: pin.trim() || undefined,
      });
    } else {
      await executeLogin({
        role: "PETUGAS",
        officialId: officialId.trim().toUpperCase(),
        password,
      });
    }
  };

  const handleQuickDemo = async (type: "WARGA" | "RT" | "BPBD") => {
    setErrorMsg(null);
    if (type === "WARGA") {
      setActiveTab("WARGA");
      setWargaIdentifier("KWL-8X9P2");
      setPin("");
      await executeLogin({ role: "WARGA", familyCode: "KWL-8X9P2" });
    } else if (type === "RT") {
      setActiveTab("PETUGAS");
      setOfficialId("RT05-RW02");
      setPassword("rt05aman");
      await executeLogin({
        role: "PETUGAS",
        officialId: "RT05-RW02",
        password: "rt05aman",
      });
    } else {
      setActiveTab("PETUGAS");
      setOfficialId("BPBD-SBY");
      setPassword("bpbdsby2026");
      await executeLogin({
        role: "PETUGAS",
        officialId: "BPBD-SBY",
        password: "bpbdsby2026",
      });
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col text-[#1C1A27] text-[18px] leading-[1.6]"
      style={{
        fontFamily: 'var(--font-atkinson), system-ui, sans-serif',
        background: "linear-gradient(#ECE8FF 0%, #FBFBFB 240px, #FBFBFB 100%)",
      }}
    >
      <Suspense fallback={null}>
        <LoginMagicLinkHandler onDetected={handleMagicLinkInvite} />
      </Suspense>
      {/* Header Solid tanpa backdrop-blur */}
      <header className="sticky top-0 z-40 bg-[#FBFBFB] border-b border-[#E4E2F2]">
        <div className="max-w-[460px] lg:max-w-[1040px] mx-auto px-5 lg:px-6 h-[76px] flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center min-h-[48px] rounded-xl focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px]"
          >
            <SikawalLogo variant="horizontal" showSubtitle={true} />
          </Link>

          <Link
            href="/register"
            className="inline-flex items-center justify-center min-h-[48px] px-5 rounded-full border-2 border-[#4330AB] bg-white text-[#4330AB] font-bold text-[15px] lg:text-[16px] hover:bg-[#F1EEFF] transition-colors shrink-0 focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px]"
          >
            Daftar Gratis
          </Link>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[420px] lg:max-w-[1040px] mx-auto px-5 lg:px-6 py-8 lg:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Panel Informasi Desktop (Tersembunyi di Mobile agar HP tetap 1 kolom ringkas) */}
          <aside className="hidden lg:flex lg:col-span-5 flex-col gap-5 pt-2">
            <span className="inline-flex items-center gap-1.5 self-start bg-[#ECF7EE] text-[#166534] border border-[#B7E0C0] rounded-full px-3.5 py-1 text-[14px] font-bold">
              <MaterialIcon name="verified_user" className="text-[18px]" />
              Gratis &amp; Tanpa NIK
            </span>

            <h2 className="text-[36px] font-bold leading-[1.15] tracking-[-0.02em] text-[#1C1A27]">
              Satu Pintu untuk{" "}
              <span className="text-[#5B4BC4]">Keluarga &amp; Relawan RT</span>
            </h2>

            <p className="text-[18px] text-[#474553]">
              Masuk untuk melihat panduan aman rumah Anda, memperbarui progres
              perbaikan, atau memantau kesiapsiagaan lingkungan.
            </p>

            <div className="space-y-4 pt-2">
              <div className="flex items-start gap-3.5 p-4 rounded-[20px] bg-white border border-[#E4E2F2]">
                <span className="w-11 h-11 rounded-full bg-[#E4DFFF] text-[#4330AB] grid place-items-center shrink-0">
                  <MaterialIcon name="home" className="text-[22px]" />
                </span>
                <div>
                  <p className="font-bold text-[17px] text-[#1C1A27]">
                    Mudah untuk Lansia
                  </p>
                  <p className="text-[15px] text-[#474553]">
                    Cukup pakai Kode Rumah atau Nomor HP tanpa email dan kata
                    sandi rumit.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 p-4 rounded-[20px] bg-white border border-[#E4E2F2]">
                <span className="w-11 h-11 rounded-full bg-[#ECF7EE] text-[#166534] grid place-items-center shrink-0">
                  <MaterialIcon name="offline_pin" className="text-[22px]" />
                </span>
                <div>
                  <p className="font-bold text-[17px] text-[#1C1A27]">
                    Siap Tanpa Sinyal
                  </p>
                  <p className="text-[15px] text-[#474553]">
                    Panduan 3 langkah dan catatan keluarga tetap bisa dibuka
                    saat internet putus.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 p-4 rounded-[20px] bg-white border border-[#E4E2F2]">
                <span className="w-11 h-11 rounded-full bg-[#ECF7EE] text-[#166534] grid place-items-center shrink-0">
                  <MaterialIcon name="lock" className="text-[22px]" />
                </span>
                <div>
                  <p className="font-bold text-[17px] text-[#1C1A27]">
                    Privasi Terjaga
                  </p>
                  <p className="text-[15px] text-[#474553]">
                    Foto kamar langsung dihapus otomatis dan catatan pribadi
                    hanya untuk keluarga.
                  </p>
                </div>
              </div>
            </div>
          </aside>

          {/* Kolom Form Login + Mode Demo Cepat */}
          <div className="lg:col-span-7 w-full lg:max-w-[520px] lg:ml-auto space-y-6">
            <section
              aria-labelledby="login-heading"
              className="bg-white rounded-[24px] border border-[#E4E2F2] p-6 sm:p-8 shadow-[0_16px_36px_rgba(60,40,160,0.08)] space-y-6"
            >
          {/* Judul & Subteks */}
          <div className="space-y-1.5">
            <h1
              id="login-heading"
              className="text-[28px] sm:text-[32px] font-bold leading-[1.15] tracking-[-0.02em] text-[#1C1A27]"
            >
              Masuk ke SIKAWAL
            </h1>
            <p className="text-[16px] sm:text-[18px] text-[#474553]">
              Pilih jenis akun Anda untuk melanjutkan.
            </p>
            {restoringSession && (
              <div
                role="status"
                className="p-3 rounded-[14px] bg-[#ECF7EE] border border-[#166534] text-[#166534] text-[15px] font-bold flex items-center gap-2"
              >
                <MaterialIcon name="offline_pin" className="text-[20px] shrink-0" />
                <span>Sesi tersimpan ditemukan. Membuka halaman utama...</span>
              </div>
            )}
            {magicLinkBanner && (
              <div
                role="status"
                className="p-3.5 rounded-[14px] bg-[#F1EEFF] border-2 border-[#4330AB] text-[#312C68] text-[15px] font-bold flex items-center gap-2.5"
              >
                <MaterialIcon name="link" className="text-[20px] text-[#4330AB] shrink-0" />
                <span>{magicLinkBanner}</span>
              </div>
            )}
          </div>

          {/* 2 Tab Sejajar (h-14) */}
          <div
            role="tablist"
            aria-label="Pilih jenis akun"
            className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-[#F1EEFF] border border-[#E4E2F2]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "WARGA"}
              data-voice-tab-desc="Masukkan Nomor HP atau Kode Rumah beserta PIN keluarga untuk membuka dasbor warga."
              onClick={() => handleSelectTab("WARGA")}
              className={`h-14 px-3 rounded-full font-bold text-[15px] sm:text-[16px] transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px] ${
                activeTab === "WARGA"
                  ? "bg-[#4330AB] text-white"
                  : "text-[#4330AB] hover:bg-white/80"
              }`}
            >
              Warga / Keluarga
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "PETUGAS"}
              data-voice-tab-desc="Masukkan ID Wilayah RT atau Instansi BPBD dan kata sandi petugas."
              onClick={() => handleSelectTab("PETUGAS")}
              className={`h-14 px-3 rounded-full font-bold text-[15px] sm:text-[16px] transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px] ${
                activeTab === "PETUGAS"
                  ? "bg-[#4330AB] text-white"
                  : "text-[#4330AB] hover:bg-white/80"
              }`}
            >
              Petugas RT / BPBD
            </button>
          </div>

          {/* TAB 1: WARGA / KELUARGA */}
          {activeTab === "WARGA" ? (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="login-warga-id"
                  className="block text-[17px] sm:text-[18px] font-bold text-[#1C1A27] mb-2"
                >
                  Nomor HP atau Kode Rumah
                </label>
                <input
                  id="login-warga-id"
                  type="text"
                  required
                  value={wargaIdentifier}
                  onChange={(e) => setWargaIdentifier(e.target.value)}
                  placeholder="0812 3456 7890 atau KWL-8X9P2"
                  className="w-full h-14 px-4 rounded-[14px] border border-[#C9C4D5] bg-[#FBFBFB] text-[17px] sm:text-[18px] text-[#1C1A27] placeholder:text-[#6A6778] focus:bg-white focus:border-[#4330AB] focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                />
              </div>

              <div>
                <label
                  htmlFor="login-warga-pin"
                  className="block text-[17px] sm:text-[18px] font-bold text-[#1C1A27] mb-2"
                >
                  PIN / Kata Sandi Keluarga
                </label>
                <div className="flex gap-2">
                  <input
                    id="login-warga-pin"
                    type={showPin ? "text" : "password"}
                    maxLength={16}
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\s/g, ""))}
                    placeholder="Kosongkan jika tanpa PIN"
                    className="flex-1 min-w-0 h-14 px-4 rounded-[14px] border border-[#C9C4D5] bg-[#FBFBFB] font-mono text-[18px] font-bold tracking-widest text-[#1C1A27] placeholder:font-sans placeholder:tracking-normal placeholder:font-normal placeholder:text-[#6A6778] focus:bg-white focus:border-[#4330AB] focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((prev) => !prev)}
                    className="h-14 px-4 rounded-[14px] border-2 border-[#4330AB] bg-white hover:bg-[#F1EEFF] text-[#4330AB] font-bold text-[15px] shrink-0 cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                  >
                    {showPin ? "Sembunyi" : "Lihat"}
                  </button>
                </div>
              </div>

              {/* Slot Notifikasi Error Kontras Tinggi di Atas Tombol Masuk */}
              {errorMsg && (
                <div
                  role="alert"
                  className="p-4 rounded-[16px] bg-[#FEE2E2] border border-[#DC2626] text-[#991B1B] text-[16px] font-bold flex items-start gap-2.5"
                >
                  <MaterialIcon
                    name="error"
                    className="text-[22px] text-[#DC2626] shrink-0 mt-0.5"
                  />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full h-14 px-6 rounded-full bg-[#A21CAD] hover:bg-[#7E008A] disabled:opacity-60 text-white font-bold text-[18px] transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px]"
              >
                {loading ? "Memuat Beranda..." : "Masuk ke Beranda Warga"}
              </button>

              <p className="text-[16px] text-[#474553] leading-relaxed text-center">
                Lupa Kode Rumah? Cek pesan WhatsApp keluarga atau tanyakan ke
                pengurus RT setempat.
              </p>
            </form>
          ) : (
            /* TAB 2: PETUGAS RT / BPBD */
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="login-official-id"
                  className="block text-[17px] sm:text-[18px] font-bold text-[#1C1A27] mb-2"
                >
                  ID Wilayah / Instansi
                </label>
                <input
                  id="login-official-id"
                  type="text"
                  required
                  value={officialId}
                  onChange={(e) => setOfficialId(e.target.value.toUpperCase())}
                  placeholder="Contoh: RT05-RW02 atau BPBD-SBY"
                  className="w-full h-14 px-4 rounded-[14px] border border-[#C9C4D5] bg-[#FBFBFB] font-mono text-[17px] sm:text-[18px] font-bold uppercase text-[#1C1A27] placeholder:font-sans placeholder:normal-case placeholder:font-normal placeholder:text-[#6A6778] focus:bg-white focus:border-[#4330AB] focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                />
              </div>

              <div>
                <label
                  htmlFor="login-staff-password"
                  className="block text-[17px] sm:text-[18px] font-bold text-[#1C1A27] mb-2"
                >
                  Kata Sandi Petugas
                </label>
                <div className="flex gap-2">
                  <input
                    id="login-staff-password"
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi petugas"
                    className="flex-1 min-w-0 h-14 px-4 rounded-[14px] border border-[#C9C4D5] bg-[#FBFBFB] text-[17px] sm:text-[18px] text-[#1C1A27] placeholder:text-[#6A6778] focus:bg-white focus:border-[#4330AB] focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="h-14 px-4 rounded-[14px] border-2 border-[#4330AB] bg-white hover:bg-[#F1EEFF] text-[#4330AB] font-bold text-[15px] shrink-0 cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                  >
                    {showPassword ? "Sembunyi" : "Lihat"}
                  </button>
                </div>
              </div>

              {/* Slot Notifikasi Error Kontras Tinggi di Atas Tombol Masuk */}
              {errorMsg && (
                <div
                  role="alert"
                  className="p-4 rounded-[16px] bg-[#FEE2E2] border border-[#DC2626] text-[#991B1B] text-[16px] font-bold flex items-start gap-2.5"
                >
                  <MaterialIcon
                    name="error"
                    className="text-[22px] text-[#DC2626] shrink-0 mt-0.5"
                  />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full h-14 px-6 rounded-full bg-[#5B4BC4] hover:bg-[#4330AB] disabled:opacity-60 text-white font-bold text-[18px] transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px]"
              >
                {loading ? "Memverifikasi..." : "Masuk Dashboard Petugas"}
              </button>
            </form>
          )}
        </section>

        {/* Kotak Akses Cepat Demo (Khusus Pengujian / Presentasi Juri) */}
        <section
          aria-label="Mode Demo Cepat"
          className="rounded-[20px] border-2 border-dashed border-[#C9C4D5] bg-[#F1EEFF]/60 p-5 space-y-3"
        >
          <div className="flex items-center gap-2 text-[15px] font-bold uppercase tracking-wider text-[#4330AB]">
            <MaterialIcon name="bolt" className="text-[20px]" />
            <span>Mode Demo Cepat</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={() => handleQuickDemo("WARGA")}
              className="w-full h-12 px-4 rounded-full border border-[#4330AB] bg-white hover:bg-[#F1EEFF] text-[#1C1A27] font-bold text-[16px] inline-flex items-center justify-between gap-2 cursor-pointer transition-colors focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
            >
              <span>Demo Warga</span>
              <span className="font-mono text-[#4330AB] text-[15px]">
                KWL-8X9P2
              </span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => handleQuickDemo("RT")}
              className="w-full h-12 px-4 rounded-full border border-[#4330AB] bg-white hover:bg-[#F1EEFF] text-[#1C1A27] font-bold text-[16px] inline-flex items-center justify-between gap-2 cursor-pointer transition-colors focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
            >
              <span>Demo Admin RT</span>
              <span className="font-mono text-[#4330AB] text-[15px]">
                RT05-RW02
              </span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => handleQuickDemo("BPBD")}
              className="w-full h-12 px-4 rounded-full border border-[#4330AB] bg-white hover:bg-[#F1EEFF] text-[#1C1A27] font-bold text-[16px] inline-flex items-center justify-between gap-2 cursor-pointer transition-colors focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
            >
              <span>Demo Admin BPBD</span>
              <span className="font-mono text-[#4330AB] text-[15px]">
                BPBD-SBY
              </span>
            </button>
          </div>
        </section>
          </div>
        </div>
      </main>
    </div>
  );
}
