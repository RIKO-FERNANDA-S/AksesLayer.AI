// app/register/page.tsx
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
  Copy,
  Check,
  LogIn,
} from "lucide-react";

type RegisterRoleTab = "WARGA" | "RT" | "BPBD";

const LOCAL_STORAGE_CACHE_KEY = "kawal_ai_household_offline_cache_v2";

export default function UnifiedRegisterPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<RegisterRoleTab>("WARGA");

  // State Form Warga
  const [rtCode, setRtCode] = useState("RT05-RW02");
  const [vulnerabilityType, setVulnerabilityType] = useState("KURSI_RODA");
  const [companionCount, setCompanionCount] = useState(1);
  const [pin, setPin] = useState("");
  const [createdFamilyCode, setCreatedFamilyCode] = useState<string | null>(
    null
  );
  const [copied, setCopied] = useState(false);

  // State Form Petugas RT / BPBD
  const [officialId, setOfficialId] = useState("");
  const [name, setName] = useState("");
  const [areaCode, setAreaCode] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSelectTab = (tab: RegisterRoleTab) => {
    setActiveTab(tab);
    setErrorMsg(null);
    setCreatedFamilyCode(null);
    if (tab === "RT") {
      setOfficialId("RT06-RW02");
      setName("Pengurus RT 06 / RW 02");
      setAreaCode("RT06-RW02");
    } else if (tab === "BPBD") {
      setOfficialId("BPBD-MLG");
      setName("BPBD Kota Malang");
      setAreaCode("KOTA-MLG");
    }
  };

  const handleCopyCreatedCode = async () => {
    if (!createdFamilyCode) return;
    try {
      await navigator.clipboard.writeText(createdFamilyCode);
    } catch {
      // Ignore
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    try {
      const payload =
        activeTab === "WARGA"
          ? {
              role: "WARGA",
              rtCode: rtCode.trim().toUpperCase(),
              vulnerabilityType,
              companionCount: Number(companionCount),
              pin: pin.trim() || undefined,
            }
          : {
              role: activeTab,
              officialId: officialId.trim().toUpperCase(),
              name: name.trim(),
              areaCode: (areaCode || officialId).trim().toUpperCase(),
              password,
            };

      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        setErrorMsg(data.error || "Gagal mendaftarkan data baru.");
        setLoading(false);
        return;
      }

      if (activeTab === "WARGA" && data.household) {
        try {
          localStorage.setItem(
            LOCAL_STORAGE_CACHE_KEY,
            JSON.stringify({
              household: data.household,
              notes: data.household.notes || [],
              latestAdvisory: null,
              deviceToken: data.deviceToken,
              updatedAt: new Date().toISOString(),
            })
          );
        } catch {
          // Ignore
        }
        setCreatedFamilyCode(data.household.familyCode);
        setLoading(false);
        return;
      }

      router.push(data.redirectTo || "/dashboard/rt");
      router.refresh();
    } catch {
      setErrorMsg("Terjadi kendala koneksi saat menghubungi server.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FBFBFB] text-[#151419] font-sans flex flex-col justify-between">
      {/* Header Bar */}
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
                KAWAL<span className="text-[#F56E0F]">.AI</span> &bull;
                Pendaftaran 3 Peran
              </span>
              <p className="text-sm text-[#6A7678]">
                Buat Kode Rumah Keluarga Baru atau Daftarkan Wilayah RT / BPBD
              </p>
            </div>
          </div>

          <Link
            href="/login"
            className="inline-flex items-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl border border-[#262626] bg-[#FBFBFB] hover:bg-[#151419] text-[#151419] hover:text-white text-sm font-bold transition-colors"
          >
            <LogIn className="w-4 h-4" strokeWidth={1.75} />
            <span>Sudah Punya Kode / Akun? Masuk</span>
          </Link>
        </div>
      </header>

      <main className="max-w-2xl w-full mx-auto px-5 py-10 my-auto">
        <section
          aria-labelledby="register-heading"
          className="bg-white rounded-2xl border border-[#262626] p-6 sm:p-8 space-y-6"
        >
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#F56E0F]">
              Pendaftaran Terhubung Database PostgreSQL
            </span>
            <h1
              id="register-heading"
              className="text-2xl sm:text-3xl font-black text-[#151419] mt-1"
            >
              Daftar di KAWAL.AI
            </h1>
            <p className="text-[18px] text-[#6A7678] mt-1 leading-relaxed">
              Pilih peran pendaftaran di bawah ini. Untuk warga &amp; lansia,
              cukup isi kondisi rumah tanpa perlu alamat email.
            </p>
          </div>

          {/* 3-Role Tab Selector */}
          <div
            role="tablist"
            aria-label="Pilih peran pendaftaran"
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
              <span>1. Rumah Warga</span>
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

          {/* Kartu Sukses Pembuatan Kode Rumah Baru */}
          {createdFamilyCode ? (
            <div className="p-6 rounded-2xl border-2 border-[#16A34A] bg-[#F0FDF4] space-y-5">
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="w-8 h-8 text-[#16A34A] shrink-0 mt-0.5"
                  strokeWidth={2}
                />
                <div>
                  <h2 className="text-xl font-black text-[#151419]">
                    Kode Rumah Keluarga Berhasil Dibuat!
                  </h2>
                  <p className="text-[18px] text-[#151419] mt-1">
                    Simpan kode 8 karakter di bawah ini untuk membuka catatan
                    rumah Anda di perangkat lain:
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-white border border-[#262626] flex items-center justify-between gap-4">
                <span className="font-mono text-2xl sm:text-3xl font-black tracking-wider text-[#151419]">
                  {createdFamilyCode}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCreatedCode}
                  className="inline-flex items-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-[#151419] text-white text-base font-bold cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-5 h-5 text-[#16A34A]" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-5 h-5" />
                      <span>Salin Kode</span>
                    </>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => router.push("/sandbox")}
                className="w-full min-h-[56px] px-6 py-4 rounded-xl bg-[#F56E0F] hover:bg-[#D95D07] text-white text-[18px] font-bold transition-colors cursor-pointer"
              >
                Lanjut Ambil Foto Kamar &amp; Jalur Evakuasi &rarr;
              </button>
            </div>
          ) : activeTab === "WARGA" ? (
            /* FORM REGISTER WARGA */
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="reg-rt-code"
                    className="block text-[18px] font-bold text-[#151419] mb-2"
                  >
                    Kode Wilayah RT / RW
                  </label>
                  <input
                    id="reg-rt-code"
                    type="text"
                    required
                    value={rtCode}
                    onChange={(e) => setRtCode(e.target.value.toUpperCase())}
                    placeholder="Contoh: RT05-RW02"
                    className="w-full min-h-[52px] px-4 py-3 rounded-xl border border-[#262626] bg-[#FBFBFB] font-mono text-[18px] font-bold uppercase text-[#151419] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-companions"
                    className="block text-[18px] font-bold text-[#151419] mb-2"
                  >
                    Jumlah Pendamping di Rumah
                  </label>
                  <select
                    id="reg-companions"
                    value={companionCount}
                    onChange={(e) => setCompanionCount(Number(e.target.value))}
                    className="w-full min-h-[52px] px-4 py-3 rounded-xl border border-[#262626] bg-[#FBFBFB] text-[18px] font-medium text-[#151419] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
                  >
                    <option value={0}>0 Orang (Sering Sendirian)</option>
                    <option value={1}>1 Orang Pendamping</option>
                    <option value={2}>2 Orang Pendamping</option>
                    <option value={3}>3+ Orang Pendamping</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-vulnerability"
                  className="block text-[18px] font-bold text-[#151419] mb-2"
                >
                  Kondisi Mobilitas Penghuni Rentan
                </label>
                <select
                  id="reg-vulnerability"
                  value={vulnerabilityType}
                  onChange={(e) => setVulnerabilityType(e.target.value)}
                  className="w-full min-h-[52px] px-4 py-3 rounded-xl border border-[#262626] bg-[#FBFBFB] text-[18px] font-medium text-[#151419] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
                >
                  <option value="KURSI_RODA">
                    Pengguna Kursi Roda (Wajib Jalur Ramp &gt; 90 cm)
                  </option>
                  <option value="GANGGUAN_PENGLIHATAN">
                    Gangguan Penglihatan / Tunanetra
                  </option>
                  <option value="BEDRIDDEN">
                    Tirah Baring di Kasur (Butuh Tandu Evakuasi)
                  </option>
                  <option value="LANSIA_MANDIRI">
                    Lansia Mandiri / Tongkat Jalan
                  </option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="reg-pin"
                  className="block text-[18px] font-bold text-[#151419] mb-2"
                >
                  PIN 4 Angka Keluarga (Opsional)
                </label>
                <input
                  id="reg-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                  placeholder="Contoh: 1234 (Boleh dikosongkan)"
                  className="w-full min-h-[52px] px-4 py-3 rounded-xl border border-[#262626] bg-[#FBFBFB] font-mono text-[18px] font-bold text-[#151419] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
                />
                <p className="text-base text-[#6A7678] mt-1">
                  Jika diisi, perangkat lain wajib memasukkan PIN 4 angka ini
                  saat membuka Kode Rumah Anda.
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[56px] px-6 py-4 rounded-xl bg-[#F56E0F] hover:bg-[#D95D07] text-white text-[18px] font-bold transition-colors cursor-pointer"
              >
                {loading
                  ? "Membuat Kode Rumah Baru..."
                  : "Buat Kode Rumah Keluarga Sekarang →"}
              </button>
            </form>
          ) : (
            /* FORM REGISTER PETUGAS RT / BPBD */
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="reg-official-id"
                    className="block text-[18px] font-bold text-[#151419] mb-2"
                  >
                    {activeTab === "RT"
                      ? "ID Wilayah RT / RW"
                      : "ID Instansi BPBD"}
                  </label>
                  <input
                    id="reg-official-id"
                    type="text"
                    required
                    value={officialId}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      setOfficialId(val);
                      if (activeTab === "RT") setAreaCode(val);
                    }}
                    placeholder={
                      activeTab === "RT" ? "RT06-RW02" : "BPBD-MLG"
                    }
                    className="w-full min-h-[52px] px-4 py-3 rounded-xl border border-[#262626] bg-[#FBFBFB] font-mono text-[18px] font-bold uppercase text-[#151419] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-area-code"
                    className="block text-[18px] font-bold text-[#151419] mb-2"
                  >
                    Kode Cakupan Wilayah
                  </label>
                  <input
                    id="reg-area-code"
                    type="text"
                    required
                    value={areaCode}
                    onChange={(e) => setAreaCode(e.target.value.toUpperCase())}
                    placeholder={
                      activeTab === "RT" ? "RT06-RW02" : "KOTA-MLG"
                    }
                    className="w-full min-h-[52px] px-4 py-3 rounded-xl border border-[#262626] bg-[#FBFBFB] font-mono text-[18px] font-bold uppercase text-[#151419] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-official-name"
                  className="block text-[18px] font-bold text-[#151419] mb-2"
                >
                  {activeTab === "RT"
                    ? "Nama Pengurus / Posko RT"
                    : "Nama Instansi BPBD Kota/Kabupaten"}
                </label>
                <input
                  id="reg-official-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={
                    activeTab === "RT"
                      ? "Contoh: Pengurus RT 06 / RW 02"
                      : "Contoh: BPBD Kota Malang"
                  }
                  className="w-full min-h-[52px] px-4 py-3 rounded-xl border border-[#262626] bg-[#FBFBFB] text-[18px] text-[#151419] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-official-password"
                  className="block text-[18px] font-bold text-[#151419] mb-2"
                >
                  Kata Sandi Petugas (Minimal 6 Karakter)
                </label>
                <input
                  id="reg-official-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter..."
                  className="w-full min-h-[52px] px-4 py-3 rounded-xl border border-[#262626] bg-[#FBFBFB] text-[18px] text-[#151419] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[56px] px-6 py-4 rounded-xl bg-[#F56E0F] hover:bg-[#D95D07] text-white text-[18px] font-bold transition-colors cursor-pointer"
              >
                {loading
                  ? "Mendaftarkan Akun Petugas..."
                  : `Daftarkan Akun ${activeTab} & Buka Dasbor →`}
              </button>
            </form>
          )}
        </section>
      </main>

      <footer className="border-t border-[#E4E4E7] py-4 px-5 text-center text-sm text-[#6A7678]">
        KAWAL.AI &bull; Seluruh akun petugas terikat pada cakupan wilayah
        masing-masing dan tidak dapat melihat catatan pribadi warga.
      </footer>
    </div>
  );
}
