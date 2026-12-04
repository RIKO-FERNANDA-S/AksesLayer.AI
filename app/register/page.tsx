// app/register/page.tsx
"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { SikawalLogo } from "@/components/ui/SikawalLogo";
import { saveFamilyPinHint, saveLocalSession } from "@/lib/local-session";

type MainTab = "WARGA" | "PETUGAS";
type StaffRole = "RT" | "BPBD";
type VulnerabilityCode =
  | "LANSIA"
  | "KURSI_RODA"
  | "TUNANETRA"
  | "TUNARUNGU";

const LOCAL_STORAGE_CACHE_KEY = "kawal_ai_household_offline_cache_v2";

const KELURAHAN_OPTIONS = [
  { code: "KEL-KETINTANG", label: "Kel. Ketintang" },
  { code: "KEL-GAYUNGAN", label: "Kel. Gayungan" },
  { code: "KEL-MENANGGAL", label: "Kel. Menanggal" },
  { code: "KEL-DUKUH-MENANGGAL", label: "Kel. Dukuh Menanggal" },
  { code: "KEL-WONOKROMO", label: "Kel. Wonokromo" },
];

const VULNERABILITY_OPTIONS: {
  value: VulnerabilityCode;
  label: string;
  icon: string;
}[] = [
  { value: "LANSIA", label: "Lansia", icon: "elderly" },
  { value: "KURSI_RODA", label: "Pengguna Kursi Roda", icon: "accessible" },
  { value: "TUNANETRA", label: "Tunanetra", icon: "visibility_off" },
  { value: "TUNARUNGU", label: "Tunarungu", icon: "hearing_disabled" },
];

const COMPANION_OPTIONS = [
  { value: 0, label: "0" },
  { value: 1, label: "1" },
  { value: 2, label: "2" },
  { value: 3, label: "3+" },
];

/** Horizontal SIKAWAL logo matching official brand guidelines. */
function SikawalWordmark() {
  return (
    <Link
      href="/"
      className="inline-flex items-center min-h-[48px] rounded-xl focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px]"
    >
      <SikawalLogo variant="horizontal" showSubtitle={true} />
    </Link>
  );
}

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

export default function UnifiedRegisterPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<MainTab>("WARGA");

  // Tab 1: Warga / Keluarga
  const [familyName, setFamilyName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [rtCode, setRtCode] = useState("RT05-RW02");
  const [kelurahanCode, setKelurahanCode] = useState("KEL-KETINTANG");
  const [streetAddress, setStreetAddress] = useState("");
  const [gpsCoords, setGpsCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);
  const [vulnerabilityType, setVulnerabilityType] =
    useState<VulnerabilityCode>("LANSIA");
  const [companionCount, setCompanionCount] = useState(1);
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);

  // Tab 2: Petugas RT / BPBD
  const [staffRole, setStaffRole] = useState<StaffRole>("RT");
  const [staffName, setStaffName] = useState("");
  const [officialId, setOfficialId] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [showStaffPassword, setShowStaffPassword] = useState(false);

  // Success & feedback states
  const [createdFamilyCode, setCreatedFamilyCode] = useState<string | null>(
    null
  );
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const showMiniMap = streetAddress.trim().length >= 4 || Boolean(gpsCoords);

  const handleSelectTab = (tab: MainTab) => {
    setActiveTab(tab);
    setErrorMsg(null);
    setCreatedFamilyCode(null);
  };

  const handleUseCurrentLocation = () => {
    setErrorMsg(null);
    if (!navigator?.geolocation) {
      setErrorMsg(
        "Lokasi HP tidak tersedia di browser ini. Silakan ketik alamat jalan atau gang."
      );
      return;
    }

    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        if (!streetAddress.trim()) {
          setStreetAddress("Lokasi GPS Terdeteksi");
        }
        setLocatingGps(false);
      },
      () => {
        setLocatingGps(false);
        setErrorMsg(
          "Izin lokasi belum aktif. Anda tetap bisa mendaftar dengan mengetik alamat jalan."
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleCopyCreatedCode = async () => {
    if (!createdFamilyCode) return;
    try {
      await navigator.clipboard.writeText(createdFamilyCode);
    } catch {
      // Ignore clipboard permission errors
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleShareWhatsApp = () => {
    if (!createdFamilyCode) return;
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://sikawal.id";
    const familyLabel = familyName.trim()
      ? ` (${familyName.trim()})`
      : "";
    const text = [
      `Halo keluarga, ini Kode Rumah SIKAWAL kita${familyLabel}:`,
      `*${createdFamilyCode}*`,
      "",
      `Gunakan kode ini untuk membuka catatan kesiapan rumah dari HP lain di ${origin}/login`,
    ].join("\n");
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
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
              familyName: familyName.trim() || undefined,
              phoneNumber: phoneNumber.trim() || undefined,
              rtCode: rtCode.trim().toUpperCase(),
              kelurahanCode,
              streetAddress: streetAddress.trim(),
              latitude: gpsCoords?.lat ?? null,
              longitude: gpsCoords?.lng ?? null,
              vulnerabilityType,
              companionCount: Number(companionCount),
              pin: pin.trim() || undefined,
            }
          : {
              role: staffRole,
              officialId: officialId.trim().toUpperCase(),
              name: staffName.trim(),
              areaCode: officialId.trim().toUpperCase(),
              kelurahanCode: "KEL-KETINTANG",
              verificationCode: verificationCode.trim(),
              password: staffPassword,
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
              household: {
                ...data.household,
                familyName: familyName.trim() || undefined,
                phoneNumber: phoneNumber.trim() || undefined,
              },
              notes: data.household.notes || [],
              latestAdvisory: null,
              deviceToken: data.deviceToken,
              updatedAt: new Date().toISOString(),
            })
          );
        } catch {
          // Ignore storage quota errors
        }
        saveLocalSession("WARGA", "/warga");
        saveFamilyPinHint(data.household.familyCode, pin.trim() || undefined);
        setCreatedFamilyCode(data.household.familyCode);
        setLoading(false);
        return;
      }

      const staffTarget =
        data.redirectTo || (staffRole === "BPBD" ? "/dashboard/bpbd" : "/dashboard/rt");
      saveLocalSession(staffRole, staffTarget);
      router.push(staffTarget);
      router.refresh();
    } catch {
      setErrorMsg("Kendala koneksi ke server. Silakan coba lagi.");
      setLoading(false);
    }
  };

  const selectedKelurahanLabel =
    KELURAHAN_OPTIONS.find((k) => k.code === kelurahanCode)?.label ??
    "Kel. Ketintang";

  return (
    <div
      className="min-h-screen flex flex-col text-[#1C1A27] text-[18px] leading-[1.6]"
      style={{
        fontFamily: 'var(--font-atkinson), system-ui, sans-serif',
        background: "linear-gradient(#ECE8FF 0%, #FBFBFB 240px, #FBFBFB 100%)",
      }}
    >
      {/* Header Ringkas Solid */}
      <header className="sticky top-0 z-40 bg-[#FBFBFB] border-b border-[#E4E2F2]">
        <div className="max-w-[760px] mx-auto px-5 h-[76px] flex items-center justify-between gap-4">
          <SikawalWordmark />
          <Link
            href="/login"
            className="inline-flex items-center justify-center min-h-[48px] px-6 rounded-full border-2 border-[#4330AB] bg-white text-[#4330AB] font-bold text-[16px] hover:bg-[#F1EEFF] transition-colors focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px]"
          >
            Masuk
          </Link>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[680px] mx-auto px-5 py-8 sm:py-12">
        <section
          aria-labelledby="register-heading"
          className="bg-white rounded-[24px] border border-[#E4E2F2] p-6 sm:p-9 shadow-[0_16px_36px_rgba(60,40,160,0.08)] space-y-6"
        >
          {/* Judul & Jaminan Privasi */}
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 bg-[#ECF7EE] text-[#166534] border border-[#B7E0C0] rounded-full px-3.5 py-1 text-[14px] font-bold">
              <MaterialIcon name="verified_user" className="text-[18px]" />
              Tanpa NIK atau KTP
            </span>
            <h1
              id="register-heading"
              className="text-[32px] sm:text-[38px] font-bold leading-[1.15] tracking-[-0.02em] text-[#1C1A27]"
            >
              Daftar Gratis
            </h1>
            <p className="text-[18px] text-[#474553]">
              Data keluarga terjaga. Tanpa NIK atau KTP, cukup isi data dasar rumah Anda.
            </p>
          </div>

          {/* 2 Tab Pengalih Peran */}
          {!createdFamilyCode && (
            <div
              role="tablist"
              aria-label="Pilih peran pendaftaran"
              className="grid grid-cols-2 gap-2 p-1.5 rounded-full bg-[#F1EEFF] border border-[#E4E2F2]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "WARGA"}
                data-voice-tab-desc="Isi formulir pendaftaran keluarga untuk mendapatkan Kode Rumah tanpa NIK atau KTP."
                onClick={() => handleSelectTab("WARGA")}
                className={`min-h-[48px] px-4 py-2 rounded-full font-bold text-[16px] sm:text-[17px] transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px] ${
                  activeTab === "WARGA"
                    ? "bg-[#4330AB] text-white"
                    : "text-[#4330AB] hover:bg-white/70"
                }`}
              >
                Warga / Keluarga
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "PETUGAS"}
                data-voice-tab-desc="Isi pendaftaran akun pengurus RT atau instansi BPBD."
                onClick={() => handleSelectTab("PETUGAS")}
                className={`min-h-[48px] px-4 py-2 rounded-full font-bold text-[16px] sm:text-[17px] transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px] ${
                  activeTab === "PETUGAS"
                    ? "bg-[#4330AB] text-white"
                    : "text-[#4330AB] hover:bg-white/70"
                }`}
              >
                Petugas RT / BPBD
              </button>
            </div>
          )}

          {/* Error Banner */}
          {errorMsg && (
            <div
              role="alert"
              className="p-4 rounded-[16px] border border-[#DC2626] bg-[#FEE2E2] text-[#991B1B] text-[17px] font-bold flex items-start gap-3"
            >
              <MaterialIcon
                name="error"
                className="text-[24px] text-[#DC2626] shrink-0 mt-0.5"
              />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Tampilan Sukses Setelah Warga Daftar */}
          {createdFamilyCode ? (
            <div className="space-y-6">
              <div className="p-6 rounded-[20px] bg-[#ECF7EE] border border-[#B7E0C0] space-y-4">
                <div className="flex items-start gap-3">
                  <MaterialIcon
                    name="check_circle"
                    className="text-[32px] text-[#166534] shrink-0"
                  />
                  <div>
                    <h2 className="text-[22px] font-bold text-[#1C1A27] leading-snug">
                      Pendaftaran Berhasil!
                    </h2>
                    <p className="text-[17px] text-[#474553] mt-1">
                      Simpan Kode Rumah ini agar keluarga bisa masuk dari HP lain.
                    </p>
                  </div>
                </div>

                <div className="p-5 rounded-[18px] bg-white border border-[#E4E2F2] flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="block text-[14px] font-bold uppercase tracking-wider text-[#474553]">
                      Kode Rumah Anda
                    </span>
                    <span className="font-mono text-[30px] sm:text-[36px] font-bold tracking-wider text-[#4330AB]">
                      {createdFamilyCode}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCreatedCode}
                    className="inline-flex items-center gap-2 min-h-[48px] px-5 rounded-full border-2 border-[#4330AB] bg-white text-[#4330AB] font-bold text-[16px] hover:bg-[#F1EEFF] transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px]"
                  >
                    <MaterialIcon
                      name={copied ? "check" : "content_copy"}
                      className="text-[20px]"
                    />
                    <span>{copied ? "Tersalin" : "Salin Kode"}</span>
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={handleShareWhatsApp}
                  className="w-full min-h-[56px] px-6 rounded-full border-2 border-[#166534] bg-[#ECF7EE] hover:bg-[#dcf2e1] text-[#166534] font-bold text-[18px] inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px]"
                >
                  <MaterialIcon name="share" className="text-[22px]" />
                  <span>Bagikan Kode ke WhatsApp Keluarga</span>
                </button>

                <Link
                  href="/warga"
                  className="w-full min-h-[56px] px-6 rounded-full bg-[#A21CAD] hover:bg-[#7E008A] text-white font-bold text-[18px] inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px]"
                >
                  <span>Lanjut ke Beranda Warga</span>
                  <MaterialIcon name="arrow_forward" className="text-[22px]" />
                </Link>
              </div>
            </div>
          ) : activeTab === "WARGA" ? (
            /* TAB 1: FORM WARGA / KELUARGA */
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Nama Keluarga */}
              <div>
                <label
                  htmlFor="reg-family-name"
                  className="block text-[18px] font-bold text-[#1C1A27] mb-2"
                >
                  Nama Keluarga
                </label>
                <input
                  id="reg-family-name"
                  type="text"
                  required
                  value={familyName}
                  onChange={(e) => setFamilyName(e.target.value)}
                  placeholder="Contoh: Keluarga Bu Sari"
                  className="w-full min-h-[52px] px-4 rounded-[14px] border border-[#C9C4D5] bg-[#FBFBFB] text-[18px] text-[#1C1A27] placeholder:text-[#6A6778] focus:bg-white focus:border-[#4330AB] focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                />
              </div>

              {/* Nomor HP */}
              <div>
                <label
                  htmlFor="reg-phone"
                  className="block text-[18px] font-bold text-[#1C1A27] mb-2"
                >
                  Nomor HP
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  inputMode="tel"
                  required
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="Contoh: 081234567890 (untuk masuk dari HP lain)"
                  className="w-full min-h-[52px] px-4 rounded-[14px] border border-[#C9C4D5] bg-[#FBFBFB] text-[18px] text-[#1C1A27] placeholder:text-[#6A6778] focus:bg-white focus:border-[#4330AB] focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                />
              </div>

              {/* Kode RT & Kelurahan (2 Kolom Sejajar) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="reg-rt-code"
                    className="block text-[18px] font-bold text-[#1C1A27] mb-2"
                  >
                    Kode RT
                  </label>
                  <input
                    id="reg-rt-code"
                    type="text"
                    required
                    value={rtCode}
                    onChange={(e) => setRtCode(e.target.value.toUpperCase())}
                    placeholder="Contoh: RT05-RW02"
                    className="w-full min-h-[52px] px-4 rounded-[14px] border border-[#C9C4D5] bg-[#FBFBFB] font-mono text-[18px] font-bold uppercase text-[#1C1A27] placeholder:text-[#6A6778] focus:bg-white focus:border-[#4330AB] focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-kelurahan"
                    className="block text-[18px] font-bold text-[#1C1A27] mb-2"
                  >
                    Kelurahan
                  </label>
                  <select
                    id="reg-kelurahan"
                    value={kelurahanCode}
                    onChange={(e) => setKelurahanCode(e.target.value)}
                    className="w-full min-h-[52px] px-4 rounded-[14px] border border-[#C9C4D5] bg-[#FBFBFB] text-[18px] text-[#1C1A27] focus:bg-white focus:border-[#4330AB] focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                  >
                    {KELURAHAN_OPTIONS.map((kel) => (
                      <option key={kel.code} value={kel.code}>
                        {kel.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Alamat Jalan / Gang + Tombol Lokasi Opsional */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="reg-street-address"
                    className="block text-[18px] font-bold text-[#1C1A27]"
                  >
                    Alamat Jalan / Gang
                  </label>
                  <button
                    type="button"
                    onClick={handleUseCurrentLocation}
                    disabled={locatingGps}
                    className="inline-flex items-center gap-1.5 min-h-[48px] px-4 rounded-full border-2 border-[#4330AB] bg-white hover:bg-[#F1EEFF] text-[#4330AB] text-[15px] font-bold transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                  >
                    <MaterialIcon name="my_location" className="text-[19px]" />
                    <span>
                      {locatingGps
                        ? "Mengambil lokasi..."
                        : "Pakai Lokasi HP (Opsional)"}
                    </span>
                  </button>
                </div>

                <input
                  id="reg-street-address"
                  type="text"
                  required
                  value={streetAddress}
                  onChange={(e) => setStreetAddress(e.target.value)}
                  placeholder="Contoh: Jl. Ketintang Baru Gang II No. 14"
                  className="w-full min-h-[52px] px-4 rounded-[14px] border border-[#C9C4D5] bg-[#FBFBFB] text-[18px] text-[#1C1A27] placeholder:text-[#6A6778] focus:bg-white focus:border-[#4330AB] focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                />

                {/* Pratinjau Peta Mini hanya muncul setelah alamat diisi atau GPS ditekan */}
                {showMiniMap && (
                  <div className="p-3.5 rounded-[16px] bg-[#F1EEFF] border border-[#E4E2F2] space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[15px] font-bold text-[#4330AB]">
                      <span className="inline-flex items-center gap-1.5">
                        <MaterialIcon
                          name="location_on"
                          className="text-[20px]"
                        />
                        Pratinjau Titik Peta RT
                      </span>
                      <span className="text-[14px] text-[#166534] bg-[#ECF7EE] border border-[#B7E0C0] px-2.5 py-0.5 rounded-full">
                        {gpsCoords ? "GPS Aktif" : "Dari Alamat"}
                      </span>
                    </div>
                    <div
                      className="h-[76px] rounded-[12px] bg-[#EBE5F8] relative overflow-hidden"
                      style={{
                        backgroundImage:
                          "radial-gradient(#4330AB33 1px, transparent 1px)",
                        backgroundSize: "10px 10px",
                      }}
                      aria-hidden="true"
                    >
                      <span className="absolute left-[22%] top-[30%] w-3.5 h-3.5 rounded-full bg-[#4330AB]/40 border-2 border-white" />
                      <span className="absolute left-[50%] top-[46%] -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#A21CAD] border-[3px] border-white shadow" />
                      <span className="absolute left-[76%] top-[62%] w-3.5 h-3.5 rounded-full bg-[#4330AB]/40 border-2 border-white" />
                    </div>
                    <p className="text-[15px] text-[#474553]">
                      {streetAddress.trim() || "Lokasi GPS"} &bull;{" "}
                      {rtCode || "RT"} &bull; {selectedKelurahanLabel}
                      {gpsCoords
                        ? ` (${gpsCoords.lat}, ${gpsCoords.lng})`
                        : ""}
                    </p>
                  </div>
                )}
              </div>

              {/* Kondisi Penghuni (4 Kartu Radio) */}
              <fieldset className="space-y-2.5">
                <legend className="block text-[18px] font-bold text-[#1C1A27]">
                  Kondisi Penghuni
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {VULNERABILITY_OPTIONS.map((opt) => {
                    const selected = vulnerabilityType === opt.value;
                    return (
                      <label
                        key={opt.value}
                        className={`min-h-[56px] p-3.5 rounded-[16px] border-2 flex items-center gap-3 cursor-pointer transition-colors ${
                          selected
                            ? "border-[#4330AB] bg-[#F1EEFF] text-[#4330AB]"
                            : "border-[#E4E2F2] bg-[#FBFBFB] text-[#1C1A27] hover:border-[#5B4BC4]"
                        }`}
                      >
                        <input
                          type="radio"
                          name="vulnerabilityType"
                          value={opt.value}
                          checked={selected}
                          onChange={() => setVulnerabilityType(opt.value)}
                          className="sr-only"
                        />
                        <span
                          className={`w-10 h-10 rounded-full grid place-items-center shrink-0 ${
                            selected
                              ? "bg-[#4330AB] text-white"
                              : "bg-[#E4DFFF] text-[#4330AB]"
                          }`}
                        >
                          <MaterialIcon
                            name={opt.icon}
                            className="text-[22px]"
                          />
                        </span>
                        <span className="font-bold text-[17px] leading-snug">
                          {opt.label}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              {/* Jumlah Pendamping (4 Tombol Angka) */}
              <fieldset className="space-y-2.5">
                <legend className="block text-[18px] font-bold text-[#1C1A27]">
                  Jumlah Pendamping di Rumah
                </legend>
                <div className="grid grid-cols-4 gap-3">
                  {COMPANION_OPTIONS.map((opt) => {
                    const selected = companionCount === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setCompanionCount(opt.value)}
                        className={`min-h-[52px] rounded-[14px] border-2 font-bold text-[20px] transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px] ${
                          selected
                            ? "border-[#4330AB] bg-[#4330AB] text-white"
                            : "border-[#E4E2F2] bg-[#FBFBFB] text-[#1C1A27] hover:border-[#5B4BC4]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {/* PIN Keluarga (6 digit/karakter) + Lihat / Sembunyi */}
              <div>
                <label
                  htmlFor="reg-pin"
                  className="block text-[18px] font-bold text-[#1C1A27] mb-2"
                >
                  PIN Keluarga (6 digit/karakter)
                </label>
                <div className="flex gap-2.5">
                  <input
                    id="reg-pin"
                    type={showPin ? "text" : "password"}
                    maxLength={6}
                    value={pin}
                    onChange={(e) =>
                      setPin(e.target.value.replace(/[^A-Za-z0-9]/g, ""))
                    }
                    placeholder="Contoh: 123456"
                    className="flex-1 min-w-0 min-h-[52px] px-4 rounded-[14px] border border-[#C9C4D5] bg-[#FBFBFB] font-mono text-[18px] font-bold tracking-widest text-[#1C1A27] placeholder:font-sans placeholder:tracking-normal placeholder:font-normal placeholder:text-[#6A6778] focus:bg-white focus:border-[#4330AB] focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((prev) => !prev)}
                    className="min-h-[52px] px-4 rounded-[14px] border-2 border-[#4330AB] bg-white hover:bg-[#F1EEFF] text-[#4330AB] font-bold text-[16px] shrink-0 cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                  >
                    {showPin ? "Sembunyi" : "Lihat"}
                  </button>
                </div>
              </div>

              {/* Tombol Utama & Tautan Kebijakan Privasi */}
              <div className="pt-2 space-y-3">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[56px] px-6 rounded-full bg-[#A21CAD] hover:bg-[#7E008A] disabled:opacity-60 text-white text-[18px] font-bold transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px]"
                >
                  {loading ? "Memproses Pendaftaran..." : "Daftar Sekarang"}
                </button>
                <p className="text-center text-[15px] text-[#474553]">
                  Dengan mendaftar, Anda menyetujui{" "}
                  <Link
                    href="/#privasi"
                    className="text-[#4330AB] font-bold underline underline-offset-4 hover:text-[#A21CAD]"
                  >
                    Kebijakan Privasi
                  </Link>{" "}
                  SIKAWAL.
                </p>
              </div>
            </form>
          ) : (
            /* TAB 2: FORM PETUGAS RT / BPBD */
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Pilihan Peran Petugas */}
              <fieldset className="space-y-2.5">
                <legend className="block text-[18px] font-bold text-[#1C1A27]">
                  Pilih Peran Petugas
                </legend>
                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      { value: "RT", label: "Admin RT", icon: "groups" },
                      {
                        value: "BPBD",
                        label: "Admin BPBD",
                        icon: "corporate_fare",
                      },
                    ] as const
                  ).map((item) => {
                    const selected = staffRole === item.value;
                    return (
                      <label
                        key={item.value}
                        className={`min-h-[56px] p-3.5 rounded-[16px] border-2 flex items-center gap-3 cursor-pointer transition-colors ${
                          selected
                            ? "border-[#4330AB] bg-[#F1EEFF] text-[#4330AB]"
                            : "border-[#E4E2F2] bg-[#FBFBFB] text-[#1C1A27] hover:border-[#5B4BC4]"
                        }`}
                      >
                        <input
                          type="radio"
                          name="staffRole"
                          value={item.value}
                          checked={selected}
                          onChange={() => setStaffRole(item.value)}
                          className="sr-only"
                        />
                        <span
                          className={`w-10 h-10 rounded-full grid place-items-center shrink-0 ${
                            selected
                              ? "bg-[#4330AB] text-white"
                              : "bg-[#E4DFFF] text-[#4330AB]"
                          }`}
                        >
                          <MaterialIcon
                            name={item.icon}
                            className="text-[22px]"
                          />
                        </span>
                        <span className="font-bold text-[17px]">
                          {item.label}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              {/* Nama Petugas */}
              <div>
                <label
                  htmlFor="reg-staff-name"
                  className="block text-[18px] font-bold text-[#1C1A27] mb-2"
                >
                  Nama Petugas
                </label>
                <input
                  id="reg-staff-name"
                  type="text"
                  required
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder={
                    staffRole === "RT"
                      ? "Contoh: Pak Hendra (Ketua RT 05)"
                      : "Contoh: Tim Siaga BPBD Surabaya"
                  }
                  className="w-full min-h-[52px] px-4 rounded-[14px] border border-[#C9C4D5] bg-[#FBFBFB] text-[18px] text-[#1C1A27] placeholder:text-[#6A6778] focus:bg-white focus:border-[#4330AB] focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                />
              </div>

              {/* ID Wilayah / Instansi */}
              <div>
                <label
                  htmlFor="reg-official-id"
                  className="block text-[18px] font-bold text-[#1C1A27] mb-2"
                >
                  ID Wilayah / Instansi
                </label>
                <input
                  id="reg-official-id"
                  type="text"
                  required
                  value={officialId}
                  onChange={(e) => setOfficialId(e.target.value.toUpperCase())}
                  placeholder={
                    staffRole === "RT"
                      ? "Contoh: RT05-RW02"
                      : "Contoh: BPBD-SBY"
                  }
                  className="w-full min-h-[52px] px-4 rounded-[14px] border border-[#C9C4D5] bg-[#FBFBFB] font-mono text-[18px] font-bold uppercase text-[#1C1A27] placeholder:font-sans placeholder:normal-case placeholder:font-normal placeholder:text-[#6A6778] focus:bg-white focus:border-[#4330AB] focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                />
              </div>

              {/* Kode Verifikasi Instansi */}
              <div>
                <label
                  htmlFor="reg-verification-code"
                  className="block text-[18px] font-bold text-[#1C1A27] mb-2"
                >
                  Kode Verifikasi Instansi
                </label>
                <input
                  id="reg-verification-code"
                  type="text"
                  required
                  minLength={4}
                  value={verificationCode}
                  onChange={(e) =>
                    setVerificationCode(e.target.value.toUpperCase())
                  }
                  placeholder="Contoh: VERIF-KETINTANG"
                  className="w-full min-h-[52px] px-4 rounded-[14px] border border-[#C9C4D5] bg-[#FBFBFB] font-mono text-[18px] font-bold uppercase text-[#1C1A27] placeholder:font-sans placeholder:normal-case placeholder:font-normal placeholder:text-[#6A6778] focus:bg-white focus:border-[#4330AB] focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                />
              </div>

              {/* Kata Sandi */}
              <div>
                <label
                  htmlFor="reg-staff-password"
                  className="block text-[18px] font-bold text-[#1C1A27] mb-2"
                >
                  Kata Sandi
                </label>
                <div className="flex gap-2.5">
                  <input
                    id="reg-staff-password"
                    type={showStaffPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={staffPassword}
                    onChange={(e) => setStaffPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="flex-1 min-w-0 min-h-[52px] px-4 rounded-[14px] border border-[#C9C4D5] bg-[#FBFBFB] text-[18px] text-[#1C1A27] placeholder:text-[#6A6778] focus:bg-white focus:border-[#4330AB] focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowStaffPassword((prev) => !prev)}
                    className="min-h-[52px] px-4 rounded-[14px] border-2 border-[#4330AB] bg-white hover:bg-[#F1EEFF] text-[#4330AB] font-bold text-[16px] shrink-0 cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                  >
                    {showStaffPassword ? "Sembunyi" : "Lihat"}
                  </button>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[56px] px-6 rounded-full bg-[#A21CAD] hover:bg-[#7E008A] disabled:opacity-60 text-white text-[18px] font-bold transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px]"
                >
                  {loading ? "Mendaftarkan Petugas..." : "Daftar Petugas"}
                </button>
              </div>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
