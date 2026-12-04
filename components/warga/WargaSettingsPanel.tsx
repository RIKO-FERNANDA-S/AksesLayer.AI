// components/warga/WargaSettingsPanel.tsx
"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DashboardWidget } from "@/components/dashboard/DashboardWidget";
import { MaterialIcon } from "@/components/dashboard/MaterialIcon";
import {
  DISABILITY_PROFILE_OPTIONS,
  normalizeDisabilityProfile,
} from "@/lib/disability-profile";
import { clearFamilyPinHint, saveFamilyPinHint } from "@/lib/local-session";
import { ShareFamilyAccessCard } from "@/components/warga/ShareFamilyAccessCard";

const RESOLVED_STEPS_STORAGE_PREFIX = "sikawal_resolved_steps_";

const KELURAHAN_OPTIONS = [
  { code: "KEL-KETINTANG", label: "Kel. Ketintang" },
  { code: "KEL-GAYUNGAN", label: "Kel. Gayungan" },
  { code: "KEL-MENANGGAL", label: "Kel. Menanggal" },
  { code: "KEL-DUKUH-MENANGGAL", label: "Kel. Dukuh Menanggal" },
  { code: "KEL-WONOKROMO", label: "Kel. Wonokromo" },
];

const COMPANION_QUICK_OPTIONS = [0, 1, 2, 3, 4];

export interface SettingsHouseholdData {
  id: string;
  familyCode: string;
  familyName?: string | null;
  rtCode: string;
  kelurahanCode?: string;
  streetAddress?: string;
  vulnerabilityType: string;
  companionCount: number;
  latestScore: number;
  publicLogisticsLabel?: string;
  hasPin?: boolean;
}

interface WargaSettingsPanelProps {
  household: SettingsHouseholdData | null;
  isOnline: boolean;
  onHouseholdUpdated: (updated: SettingsHouseholdData) => void;
  onChecklistReset?: () => void;
}

export function WargaSettingsPanel({
  household,
  isOnline,
  onHouseholdUpdated,
  onChecklistReset,
}: WargaSettingsPanelProps) {
  const router = useRouter();

  // State Profil & Data Keluarga
  const [familyName, setFamilyName] = useState(household?.familyName || "");
  const [rtCode, setRtCode] = useState(household?.rtCode || "RT05-RW02");
  const [kelurahanCode, setKelurahanCode] = useState(
    household?.kelurahanCode || "KEL-KETINTANG"
  );
  const [streetAddress, setStreetAddress] = useState(
    household?.streetAddress || "Jl. Ketintang Baru"
  );
  const [vulnerabilityType, setVulnerabilityType] = useState(
    normalizeDisabilityProfile(household?.vulnerabilityType)
  );
  const [companionCount, setCompanionCount] = useState<number>(
    household?.companionCount ?? 1
  );
  const [gpsCoords, setGpsCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // State Ubah Kata Sandi / PIN Keluarga
  const [pinSyncOverride, setPinSyncOverride] = useState<boolean | null>(null);
  const hasPin =
    pinSyncOverride !== null ? pinSyncOverride : Boolean(household?.hasPin);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);

  const [savingPassword, setSavingPassword] = useState(false);
  const [removingPassword, setRemovingPassword] = useState(false);
  const [confirmRemovePin, setConfirmRemovePin] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // State Kode Rumah, Checklist & Perangkat Lain
  const [copiedCode, setCopiedCode] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [revokingDevices, setRevokingDevices] = useState(false);
  const [securityMsg, setSecurityMsg] = useState<string | null>(null);

  // Sinkronkan status hasPin aktual dari server agar state lokal tidak kedaluwarsa
  useEffect(() => {
    if (!household?.id || !isOnline) return;
    let active = true;
    fetch("/api/household/settings", { method: "GET" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.household) return;
        const serverHasPin = Boolean(data.household.hasPin);
        setPinSyncOverride(serverHasPin);
      })
      .catch(() => {
        // Abaikan jika offline / gagal memuat sinkronisasi awal
      });
    return () => {
      active = false;
    };
  }, [household?.id, isOnline]);

  if (!household) {
    return (
      <DashboardWidget
        title="Pengaturan Keluarga"
        subtitle="Data keluarga belum dimuat. Silakan masuk kembali atau muat ulang halaman."
        icon="settings"
      >
        <p className="text-[16px] text-[#474553]">
          Jika Anda membuka halaman ini untuk pertama kali, tunggu beberapa saat
          atau buka menu Ringkasan Rumah terlebih dahulu.
        </p>
      </DashboardWidget>
    );
  }

  const handleUseCurrentLocation = () => {
    setProfileError(null);
    setProfileSuccess(null);
    if (!navigator?.geolocation) {
      setProfileError(
        "Lokasi GPS tidak tersedia di browser ini. Anda tetap bisa mengisi alamat jalan."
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
        setLocatingGps(false);
        setProfileSuccess(
          "Titik GPS HP berhasil diambil. Tekan Simpan Data Keluarga untuk memperbarui."
        );
      },
      () => {
        setLocatingGps(false);
        setProfileError(
          "Izin lokasi belum aktif. Alamat jalan tetap dapat disimpan tanpa GPS."
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);

    if (!isOnline) {
      setProfileError(
        "Internet sedang putus. Perubahan profil keluarga membutuhkan koneksi aktif."
      );
      return;
    }

    if (streetAddress.trim().length < 4) {
      setProfileError("Alamat jalan / gang rumah minimal 4 karakter.");
      return;
    }

    if (rtCode.trim().length < 2) {
      setProfileError("Kode RT/RW wajib diisi.");
      return;
    }

    setSavingProfile(true);
    try {
      const res = await fetch("/api/household/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "profile",
          familyName: familyName.trim(),
          rtCode: rtCode.trim().toUpperCase(),
          kelurahanCode,
          streetAddress: streetAddress.trim(),
          latitude: gpsCoords?.lat ?? null,
          longitude: gpsCoords?.lng ?? null,
          vulnerabilityType,
          companionCount: Number(companionCount),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.success) {
        setProfileError(data?.error || "Gagal menyimpan data keluarga.");
        setSavingProfile(false);
        return;
      }

      if (data.household) {
        setFamilyName(data.household.familyName || "");
        setRtCode(data.household.rtCode || rtCode);
        setKelurahanCode(data.household.kelurahanCode || kelurahanCode);
        setStreetAddress(data.household.streetAddress || streetAddress);
        setVulnerabilityType(
          normalizeDisabilityProfile(data.household.vulnerabilityType)
        );
        setCompanionCount(data.household.companionCount ?? companionCount);
        setPinSyncOverride(Boolean(data.household.hasPin));
        onHouseholdUpdated(data.household);
      }

      setGpsCoords(null);
      setProfileSuccess(
        data.message || "Profil dan data keluarga berhasil diperbarui."
      );
      router.refresh();
    } catch {
      setProfileError(
        "Kendala koneksi saat menyimpan data keluarga. Silakan coba lagi."
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!isOnline) {
      setPasswordError(
        "Internet sedang putus. Mengubah kata sandi / PIN membutuhkan koneksi aktif."
      );
      return;
    }

    if (hasPin && !currentPassword.trim()) {
      setPasswordError("Masukkan kata sandi / PIN saat ini terlebih dahulu.");
      return;
    }

    const cleanNew = newPassword.trim();
    if (cleanNew.length < 4 || cleanNew.length > 16) {
      setPasswordError("Kata sandi / PIN baru harus 4 sampai 16 karakter.");
      return;
    }

    if (!/^[^\s]+$/.test(cleanNew)) {
      setPasswordError(
        "Kata sandi / PIN tidak boleh mengandung spasi."
      );
      return;
    }

    if (cleanNew !== confirmPassword.trim()) {
      setPasswordError("Konfirmasi kata sandi / PIN baru belum sama.");
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch("/api/household/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "password",
          currentPassword: currentPassword.trim() || undefined,
          newPassword: cleanNew,
          confirmPassword: confirmPassword.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.success) {
        if (data?.requiresCurrentPassword) {
          setPinSyncOverride(true);
          onHouseholdUpdated({ ...household, hasPin: true });
        }
        setPasswordError(
          data?.error || "Gagal memperbarui kata sandi / PIN keluarga."
        );
        setSavingPassword(false);
        return;
      }

      setPinSyncOverride(true);
      saveFamilyPinHint(household.familyCode, cleanNew);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setConfirmRemovePin(false);
      onHouseholdUpdated({ ...household, hasPin: true });
      setPasswordSuccess(
        data.message || "Kata sandi / PIN keluarga berhasil diperbarui."
      );
    } catch {
      setPasswordError(
        "Kendala koneksi saat mengubah kata sandi / PIN. Silakan coba lagi."
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const handleRemovePassword = async () => {
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!isOnline) {
      setPasswordError(
        "Internet sedang putus. Menonaktifkan kata sandi / PIN membutuhkan koneksi aktif."
      );
      return;
    }

    if (!currentPassword.trim()) {
      setPasswordError(
        "Isi kolom Kata Sandi / PIN Saat Ini terlebih dahulu untuk menonaktifkannya."
      );
      return;
    }

    setRemovingPassword(true);
    try {
      const res = await fetch("/api/household/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "remove-password",
          currentPassword: currentPassword.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setPasswordError(
          data?.error || "Gagal menonaktifkan kata sandi / PIN."
        );
        setRemovingPassword(false);
        return;
      }

      setPinSyncOverride(false);
      clearFamilyPinHint(household.familyCode);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setConfirmRemovePin(false);
      onHouseholdUpdated({ ...household, hasPin: false });
      setPasswordSuccess(
        data.message || "Kata sandi / PIN keluarga berhasil dinonaktifkan."
      );
    } catch {
      setPasswordError("Kendala koneksi saat memproses permintaan.");
    } finally {
      setRemovingPassword(false);
    }
  };

  const handleResetChecklist = () => {
    setSecurityMsg(null);
    try {
      localStorage.removeItem(
        `${RESOLVED_STEPS_STORAGE_PREFIX}${household.familyCode}`
      );
    } catch {
      // Ignore storage error
    }
    onChecklistReset?.();
    setSecurityMsg(
      "Daftar centang Panduan 3 Langkah telah diset ulang ke kondisi awal."
    );
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(household.familyCode);
    } catch {
      // Ignore clipboard permission errors
    }
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  const handleShareWhatsApp = () => {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://sikawal.id";
    const nameLabel = familyName.trim() || "Keluarga";
    const text = [
      `Kode Rumah SIKAWAL (${nameLabel}):`,
      `*${household.familyCode}*`,
      `Alamat: ${streetAddress || "-"} (${rtCode})`,
      "",
      `Buka panduan aman rumah dari HP lain di ${origin}/login`,
    ].join("\n");
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const handleRevokeOtherDevices = async () => {
    setRevokingDevices(true);
    setSecurityMsg(null);
    try {
      const res = await fetch("/api/household/revoke-devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ householdId: household.id }),
      });
      const data = await res.json();
      if (res.ok) {
        setSecurityMsg(
          data.message ||
            "Semua perangkat lain berhasil dikeluarkan. Hanya HP ini yang aktif."
        );
      } else {
        setSecurityMsg(data.error || "Gagal mengeluarkan perangkat lain.");
      }
    } catch {
      setSecurityMsg("Koneksi putus. Coba lagi saat internet kembali aktif.");
    } finally {
      setRevokingDevices(false);
      setConfirmRevoke(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Kiri: Set Ulang Profil & Data Keluarga */}
      <DashboardWidget
        title="Set Ulang Profil & Data Keluarga"
        subtitle="Atur ulang nama keluarga, kondisi difabel/lansia, jumlah orang di rumah, dan alamat rumah Anda."
        icon="family_restroom"
        className="xl:col-span-7"
      >
        <form onSubmit={handleSaveProfile} className="space-y-6">
          {/* 1. Nama Keluarga */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <label
                htmlFor="set-family-name"
                className="block text-[17px] font-bold text-[#1C1A27]"
              >
                Nama Keluarga
              </label>
              {familyName.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => setFamilyName("")}
                  className="min-h-[36px] px-3 rounded-full border border-[#E4E2F2] bg-[#FBFBFB] hover:bg-[#F1EEFF] text-[#4330AB] font-bold text-[13px] cursor-pointer"
                >
                  Kosongkan Nama
                </button>
              )}
            </div>
            <input
              id="set-family-name"
              type="text"
              maxLength={80}
              value={familyName}
              onChange={(e) => setFamilyName(e.target.value)}
              placeholder={`Contoh: Keluarga Bapak Slamet (kosong = Keluarga ${household.familyCode})`}
              className="w-full min-h-[52px] px-4 rounded-[14px] border border-[#C9C4D5] bg-[#FBFBFB] text-[18px] text-[#1C1A27] placeholder:text-[#6A6778] focus:bg-white focus:border-[#4330AB] focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
            />
            <p className="text-[14px] text-[#474553] mt-1.5">
              Nama ini hanya tampil di dasbor keluarga Anda dan tidak dibagikan
              ke peta publik RT/BPBD.
            </p>
          </div>

          {/* 2. Kondisi Difabel / Lansia */}
          <fieldset className="space-y-2.5">
            <legend className="block text-[17px] font-bold text-[#1C1A27]">
              Kondisi Difabel / Lansia di Rumah
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {DISABILITY_PROFILE_OPTIONS.map((opt) => {
                const selected = vulnerabilityType === opt.value;
                return (
                  <label
                    key={opt.value}
                    className={`min-h-[72px] p-3.5 rounded-[16px] border-2 flex items-start gap-3 cursor-pointer transition-colors focus-within:outline-[3px] focus-within:outline-[#A21CAD] focus-within:outline-offset-[2px] ${
                      selected
                        ? "border-[#4330AB] bg-[#F1EEFF] text-[#4330AB]"
                        : "border-[#E4E2F2] bg-[#FBFBFB] text-[#1C1A27] hover:border-[#5B4BC4]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="settingsVulnerabilityType"
                      value={opt.value}
                      checked={selected}
                      onChange={() => setVulnerabilityType(opt.value)}
                      className="sr-only"
                    />
                    <span
                      className={`w-10 h-10 rounded-full grid place-items-center shrink-0 mt-0.5 ${
                        selected
                          ? "bg-[#4330AB] text-white"
                          : "bg-[#E4DFFF] text-[#4330AB]"
                      }`}
                    >
                      <MaterialIcon name={opt.icon} className="text-[22px]" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-bold text-[16px] leading-snug">
                        {opt.label}
                      </span>
                      <span className="block text-[13px] font-normal text-[#474553] leading-snug mt-0.5">
                        {opt.desc}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {/* 3. Jumlah Orang / Pendamping di Rumah */}
          <fieldset className="space-y-3">
            <legend className="block text-[17px] font-bold text-[#1C1A27]">
              Jumlah Orang / Pendamping Sehat di Rumah
            </legend>
            <p className="text-[14px] text-[#474553]">
              Menentukan kebutuhan jumlah relawan bantuan &amp; perhitungan skor
              evakuasi rumah Anda.
            </p>

            {/* Stepper - / + */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center rounded-[16px] border border-[#C9C4D5] bg-[#FBFBFB] p-1.5 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCompanionCount((c) => Math.max(0, c - 1))
                  }
                  disabled={companionCount <= 0}
                  aria-label="Kurangi jumlah orang di rumah"
                  className="w-12 h-12 rounded-[12px] bg-white border border-[#E4E2F2] hover:bg-[#F1EEFF] disabled:opacity-40 text-[#4330AB] font-extrabold text-[22px] grid place-items-center cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD]"
                >
                  −
                </button>
                <span className="min-w-[130px] text-center font-bold text-[18px] text-[#1C1A27] tabular-nums px-2">
                  {companionCount === 0
                    ? "0 (Sendiri)"
                    : `${companionCount} Orang`}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setCompanionCount((c) => Math.min(10, c + 1))
                  }
                  disabled={companionCount >= 10}
                  aria-label="Tambah jumlah orang di rumah"
                  className="w-12 h-12 rounded-[12px] bg-white border border-[#E4E2F2] hover:bg-[#F1EEFF] disabled:opacity-40 text-[#4330AB] font-extrabold text-[22px] grid place-items-center cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD]"
                >
                  +
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {COMPANION_QUICK_OPTIONS.map((val) => {
                  const selected = companionCount === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setCompanionCount(val)}
                      className={`min-w-[48px] min-h-[48px] px-3 rounded-[12px] border-2 font-bold text-[16px] transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] ${
                        selected
                          ? "border-[#4330AB] bg-[#4330AB] text-white"
                          : "border-[#E4E2F2] bg-[#FBFBFB] text-[#1C1A27] hover:border-[#5B4BC4]"
                      }`}
                    >
                      {val}
                    </button>
                  );
                })}
              </div>
            </div>
          </fieldset>

          {/* 4. RT/RW & Kelurahan */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="set-rt-code"
                className="block text-[17px] font-bold text-[#1C1A27] mb-2"
              >
                Kode RT / RW
              </label>
              <input
                id="set-rt-code"
                type="text"
                required
                value={rtCode}
                onChange={(e) => setRtCode(e.target.value.toUpperCase())}
                placeholder="RT05-RW02"
                className="w-full min-h-[52px] px-4 rounded-[14px] border border-[#C9C4D5] bg-[#FBFBFB] font-mono text-[18px] font-bold uppercase text-[#1C1A27] focus:bg-white focus:border-[#4330AB] focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
              />
            </div>

            <div>
              <label
                htmlFor="set-kelurahan"
                className="block text-[17px] font-bold text-[#1C1A27] mb-2"
              >
                Kelurahan
              </label>
              <select
                id="set-kelurahan"
                value={kelurahanCode}
                onChange={(e) => setKelurahanCode(e.target.value)}
                className="w-full min-h-[52px] px-4 rounded-[14px] border border-[#C9C4D5] bg-[#FBFBFB] text-[17px] text-[#1C1A27] focus:bg-white focus:border-[#4330AB] focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
              >
                {KELURAHAN_OPTIONS.map((kel) => (
                  <option key={kel.code} value={kel.code}>
                    {kel.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 5. Alamat Jalan / Gang + GPS */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="set-street-address"
                className="block text-[17px] font-bold text-[#1C1A27]"
              >
                Alamat Jalan / Gang Rumah
              </label>
              <button
                type="button"
                onClick={handleUseCurrentLocation}
                disabled={locatingGps}
                className="inline-flex items-center gap-1.5 min-h-[48px] px-4 rounded-full border-2 border-[#4330AB] bg-white hover:bg-[#F1EEFF] text-[#4330AB] text-[15px] font-bold transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
              >
                <MaterialIcon name="my_location" className="text-[19px]" />
                <span>
                  {locatingGps ? "Mengambil GPS..." : "Perbarui Titik GPS HP"}
                </span>
              </button>
            </div>

            <input
              id="set-street-address"
              type="text"
              required
              value={streetAddress}
              onChange={(e) => setStreetAddress(e.target.value)}
              placeholder="Contoh: Jl. Ketintang Baru Gang II No. 14"
              className="w-full min-h-[52px] px-4 rounded-[14px] border border-[#C9C4D5] bg-[#FBFBFB] text-[18px] text-[#1C1A27] focus:bg-white focus:border-[#4330AB] focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
            />

            {gpsCoords && (
              <p className="text-[14px] font-bold text-[#166534]">
                Koordinat baru siap disimpan: {gpsCoords.lat}, {gpsCoords.lng}
              </p>
            )}
          </div>

          {profileError && (
            <div
              role="alert"
              className="p-3.5 rounded-[14px] bg-[#FEE2E2] border border-[#DC2626] text-[#991B1B] font-bold text-[16px]"
            >
              {profileError}
            </div>
          )}

          {profileSuccess && (
            <div
              role="status"
              className="p-3.5 rounded-[14px] bg-[#ECF7EE] border border-[#166534] text-[#166534] font-bold text-[16px]"
            >
              {profileSuccess}
            </div>
          )}

          <button
            type="submit"
            disabled={savingProfile}
            className="w-full sm:w-auto min-h-[56px] px-8 rounded-full bg-[#A21CAD] hover:bg-[#7E008A] disabled:opacity-60 text-white font-bold text-[18px] transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px]"
          >
            {savingProfile ? "Menyimpan..." : "Simpan Data Keluarga"}
          </button>
        </form>
      </DashboardWidget>

      {/* Kanan: Ubah Password / PIN & Reset / Keamanan Perangkat */}
      <div className="xl:col-span-5 space-y-6">
        <DashboardWidget
          title="Ubah Kata Sandi / PIN Keluarga"
          subtitle="Lindungi Kode Rumah Anda saat dibuka dari HP anggota keluarga lain."
          icon="lock"
        >
          <form onSubmit={handleSavePassword} className="space-y-4">
            <div
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-[14px] border text-[14px] font-bold ${
                hasPin
                  ? "bg-[#ECF7EE] border-[#B7E0C0] text-[#166534]"
                  : "bg-[#FEF3C7] border-[#D97706] text-[#92400E]"
              }`}
            >
              <MaterialIcon
                name={hasPin ? "verified_user" : "lock_open"}
                className="text-[18px]"
              />
              <span>
                {hasPin
                  ? "Kata sandi / PIN keluarga aktif"
                  : "Belum ada kata sandi / PIN"}
              </span>
            </div>

            {hasPin && (
              <div>
                <label
                  htmlFor="set-current-password"
                  className="block text-[17px] font-bold text-[#1C1A27] mb-1.5"
                >
                  Kata Sandi / PIN Saat Ini
                </label>
                <div className="flex gap-2">
                  <input
                    id="set-current-password"
                    type={showCurrentPw ? "text" : "password"}
                    maxLength={16}
                    required
                    value={currentPassword}
                    onChange={(e) =>
                      setCurrentPassword(e.target.value.replace(/\s/g, ""))
                    }
                    placeholder="Masukkan sandi/PIN lama"
                    className="flex-1 min-w-0 min-h-[52px] px-4 rounded-[14px] border border-[#C9C4D5] bg-[#FBFBFB] font-mono text-[18px] font-bold text-[#1C1A27] focus:bg-white focus:border-[#4330AB] focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPw((v) => !v)}
                    className="min-h-[52px] px-4 rounded-[14px] border border-[#E4E2F2] bg-[#F1EEFF] text-[#4330AB] font-bold text-[15px] cursor-pointer"
                  >
                    {showCurrentPw ? "Tutup" : "Lihat"}
                  </button>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="set-new-password"
                className="block text-[17px] font-bold text-[#1C1A27] mb-1.5"
              >
                Kata Sandi / PIN Baru (4–16 karakter)
              </label>
              <div className="flex gap-2">
                <input
                  id="set-new-password"
                  type={showNewPw ? "text" : "password"}
                  maxLength={16}
                  required
                  value={newPassword}
                  onChange={(e) =>
                    setNewPassword(e.target.value.replace(/\s/g, ""))
                  }
                  placeholder="Contoh: 1234 atau aman2026"
                  className="flex-1 min-w-0 min-h-[52px] px-4 rounded-[14px] border border-[#C9C4D5] bg-[#FBFBFB] font-mono text-[18px] font-bold text-[#1C1A27] placeholder:font-sans placeholder:font-normal placeholder:text-[16px] focus:bg-white focus:border-[#4330AB] focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPw((v) => !v)}
                  className="min-h-[52px] px-4 rounded-[14px] border border-[#E4E2F2] bg-[#F1EEFF] text-[#4330AB] font-bold text-[15px] cursor-pointer"
                >
                  {showNewPw ? "Tutup" : "Lihat"}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="set-confirm-password"
                className="block text-[17px] font-bold text-[#1C1A27] mb-1.5"
              >
                Ulangi Kata Sandi / PIN Baru
              </label>
              <input
                id="set-confirm-password"
                type={showNewPw ? "text" : "password"}
                maxLength={16}
                required
                value={confirmPassword}
                onChange={(e) =>
                  setConfirmPassword(e.target.value.replace(/\s/g, ""))
                }
                placeholder="Ketik ulang kata sandi / PIN baru"
                className="w-full min-h-[52px] px-4 rounded-[14px] border border-[#C9C4D5] bg-[#FBFBFB] font-mono text-[18px] font-bold text-[#1C1A27] placeholder:font-sans placeholder:font-normal placeholder:text-[16px] focus:bg-white focus:border-[#4330AB] focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
              />
            </div>

            {passwordError && (
              <div
                role="alert"
                className="p-3.5 rounded-[14px] bg-[#FEE2E2] border border-[#DC2626] text-[#991B1B] font-bold text-[16px]"
              >
                {passwordError}
              </div>
            )}

            {passwordSuccess && (
              <div
                role="status"
                className="p-3.5 rounded-[14px] bg-[#ECF7EE] border border-[#166534] text-[#166534] font-bold text-[16px]"
              >
                {passwordSuccess}
              </div>
            )}

            <button
              type="submit"
              disabled={savingPassword}
              className="w-full min-h-[56px] px-6 rounded-full bg-[#4330AB] hover:bg-[#312C68] disabled:opacity-60 text-white font-bold text-[17px] transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px]"
            >
              {savingPassword
                ? "Menyimpan..."
                : hasPin
                ? "Simpan Kata Sandi / PIN Baru"
                : "Aktifkan Kata Sandi / PIN"}
            </button>

            {hasPin && !confirmRemovePin && (
              <button
                type="button"
                onClick={() => setConfirmRemovePin(true)}
                className="w-full min-h-[48px] px-4 rounded-full border border-[#C9C4D5] bg-white hover:bg-[#FBFBFB] text-[#474553] font-bold text-[15px] cursor-pointer"
              >
                Nonaktifkan Kata Sandi / PIN
              </button>
            )}

            {hasPin && confirmRemovePin && (
              <div className="p-3.5 rounded-[14px] bg-[#FEF3C7]/60 border border-[#D97706] space-y-2.5">
                <p className="text-[14px] font-bold text-[#92400E]">
                  Isi Kata Sandi / PIN Saat Ini di atas, lalu konfirmasi untuk
                  masuk hanya dengan Kode Rumah.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmRemovePin(false)}
                    className="h-11 rounded-full border border-[#4330AB] bg-white text-[#4330AB] font-bold text-[14px] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={removingPassword}
                    onClick={handleRemovePassword}
                    className="h-11 rounded-full bg-[#D97706] text-white font-bold text-[14px] cursor-pointer"
                  >
                    {removingPassword ? "Memproses..." : "Ya, Nonaktifkan"}
                  </button>
                </div>
              </div>
            )}
          </form>
        </DashboardWidget>

        <DashboardWidget
          title="Kode Rumah, Reset Checklist & Perangkat"
          subtitle="Bagikan kode ke keluarga, set ulang progres panduan, atau keluarkan HP lain."
          icon="key"
        >
          <div className="space-y-4">
            <div className="p-4 rounded-[16px] bg-[#F1EEFF] border border-[#E4E2F2] space-y-3">
              <span className="block font-mono text-[28px] font-extrabold tracking-wider text-[#4330AB]">
                {household.familyCode}
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="min-h-[48px] px-4 rounded-full border-2 border-[#4330AB] bg-white hover:bg-[#F1EEFF] text-[#4330AB] font-bold text-[15px] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <MaterialIcon
                    name={copiedCode ? "check" : "content_copy"}
                    className="text-[18px]"
                  />
                  <span>{copiedCode ? "Tersalin" : "Salin Kode"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleShareWhatsApp}
                  className="min-h-[48px] px-4 rounded-full border-2 border-[#166534] bg-[#ECF7EE] hover:bg-[#dcf2e1] text-[#166534] font-bold text-[15px] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <MaterialIcon name="share" className="text-[18px]" />
                  <span>Kirim WhatsApp</span>
                </button>
              </div>
            </div>

            <ShareFamilyAccessCard
              familyCode={household.familyCode}
              familyName={familyName || household.familyName}
              streetAddress={streetAddress || household.streetAddress}
              rtCode={rtCode || household.rtCode}
              hasPin={hasPin}
              compact
            />

            {securityMsg && (
              <p
                role="status"
                className="p-3 rounded-[12px] bg-[#ECF7EE] border border-[#B7E0C0] text-[15px] font-bold text-[#166534]"
              >
                {securityMsg}
              </p>
            )}

            <button
              type="button"
              onClick={handleResetChecklist}
              className="w-full min-h-[52px] px-4 rounded-full border-2 border-[#4330AB] bg-white hover:bg-[#F1EEFF] text-[#4330AB] font-bold text-[15px] inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <MaterialIcon name="restart_alt" className="text-[20px]" />
              <span>Set Ulang Checklist Panduan 3 Langkah</span>
            </button>

            {!confirmRevoke ? (
              <button
                type="button"
                onClick={() => setConfirmRevoke(true)}
                className="w-full min-h-[52px] px-4 rounded-full border border-[#DC2626] bg-white hover:bg-[#FEE2E2] text-[#991B1B] font-bold text-[15px] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <MaterialIcon name="devices_off" className="text-[20px]" />
                <span>Keluarkan Semua Perangkat Lain</span>
              </button>
            ) : (
              <div className="p-4 rounded-[14px] bg-[#FEE2E2]/40 border border-[#DC2626] space-y-3">
                <p className="text-[15px] font-bold text-[#991B1B]">
                  Yakin keluarkan semua HP pendamping lain? Hanya HP ini yang
                  tetap masuk.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmRevoke(false)}
                    className="h-12 rounded-full border border-[#4330AB] bg-white text-[#4330AB] font-bold text-[15px] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={revokingDevices}
                    onClick={handleRevokeOtherDevices}
                    className="h-12 rounded-full bg-[#DC2626] text-white font-bold text-[15px] cursor-pointer"
                  >
                    {revokingDevices ? "Memproses..." : "Ya, Keluarkan"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </DashboardWidget>
      </div>
    </div>
  );
}
