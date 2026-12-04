// lib/disability-profile.ts
import type { VulnerableCategory } from "./contracts";

export type DisabilityProfile =
  | "LANSIA"
  | "KURSI_RODA"
  | "TUNANETRA"
  | "TUNARUNGU";

export interface DisabilityProfileOption {
  value: DisabilityProfile;
  label: string;
  desc: string;
  icon: string;
  triageCategory: VulnerableCategory;
  baseAdaptiveSop: string[];
  volunteerDispatchNote: string;
}

export const DISABILITY_PROFILE_OPTIONS: DisabilityProfileOption[] = [
  {
    value: "LANSIA",
    label: "Lansia",
    desc: "Orang tua dengan gerak melambat atau memakai tongkat",
    icon: "elderly",
    triageCategory: "ELDERLY_CANE_OR_DEAF",
    baseAdaptiveSop: [
      "Pastikan pegangan tangan (handrail) atau sandaran kokoh tersedia dari samping kasur sampai pintu keluar.",
      "Siapkan alas kaki anti-slip, kacamata, dan obat rutin 7 hari dalam tas kecil di samping tempat tidur.",
      "Hindari terburu-buru di permukaan basah; gunakan jalur paling rata dengan pencahayaan terang.",
    ],
    volunteerDispatchNote:
      "Siapkan 1–2 relawan pendamping jalan bertempo tenang, bantu bawa tas obat rutin, dan hindari jalur tangga curam.",
  },
  {
    value: "KURSI_RODA",
    label: "Pengguna Kursi Roda",
    desc: "Memerlukan lebar jalur minimal 90 cm & papan miring (ramp)",
    icon: "accessible",
    triageCategory: "FULL_WHEELCHAIR_OR_BLIND",
    baseAdaptiveSop: [
      "Pastikan lebar bersih jalur dari samping tempat tidur ke pintu keluar minimal 90 cm agar kursi roda dapat berbelok lurus.",
      "Siapkan papan miring (ramp) portabel dengan kemiringan landai pada setiap undakan pintu atau teras.",
      "Parkirkan kursi roda dalam posisi siap pakai (rem terkunci) tepat di samping ranjang sebelum tidur.",
    ],
    volunteerDispatchNote:
      "Siapkan minimal 2 relawan & papan ramp portabel; pastikan akses pintu keluar cukup lebar (>= 90 cm) untuk manuver kursi roda.",
  },
  {
    value: "TUNANETRA",
    label: "Tunanetra",
    desc: "Memerlukan lantai bebas hambatan & penanda raba konsisten",
    icon: "visibility_off",
    triageCategory: "FULL_WHEELCHAIR_OR_BLIND",
    baseAdaptiveSop: [
      "Jaga jalur lantai dari kasur menuju pintu 100% bebas kabel, karpet terlipat, pot, atau barang pindahan mendadak.",
      "Jangan memindahkan posisi perabot utama tanpa memberi tahu penghuni agar peta jalur raba di rumah tetap konsisten.",
      "Letakkan tongkat bantu dan peluit darurat di tempat gantung yang selalu sama di samping kepala ranjang.",
    ],
    volunteerDispatchNote:
      "Relawan wajib memberi panduan suara jelas & tawarkan lengan/bahu pemandu; bersihkan benda lantai serta tutup got di depan pintu.",
  },
  {
    value: "TUNARUNGU",
    label: "Tunarungu",
    desc: "Memerlukan sinyal visual (senter/lampu) & ketukan langsung",
    icon: "hearing_disabled",
    triageCategory: "ELDERLY_CANE_OR_DEAF",
    baseAdaptiveSop: [
      "Simpan senter berkedip/lampu darurat dan penanda getar atau kartu darurat tepat di meja samping kasur.",
      "Atur letak kasur atau cermin agar cahaya dari pintu kamar atau sinyal ketukan mudah terlihat saat malam hari.",
      "Sepakati isyarat lampu kedip atau ketukan pintu khusus bersama keluarga/tetangga terdekat saat evakuasi.",
    ],
    volunteerDispatchNote:
      "Ketuk pintu & beri sinyal visual langsung (lampu/senter/lambaian di depan pandangan), jangan hanya memanggil atau membunyikan peluit dari luar.",
  },
];

export function normalizeDisabilityProfile(
  raw?: string | null
): DisabilityProfile {
  const code = (raw || "").trim().toUpperCase();
  if (code === "KURSI_RODA" || code === "BEDRIDDEN") return "KURSI_RODA";
  if (code === "TUNANETRA" || code === "GANGGUAN_PENGLIHATAN") {
    return "TUNANETRA";
  }
  if (code === "TUNARUNGU") return "TUNARUNGU";
  if (code === "LANSIA" || code === "LANSIA_MANDIRI") return "LANSIA";
  return "LANSIA";
}

export function getDisabilityProfileMeta(
  raw?: string | null
): DisabilityProfileOption {
  const normalized = normalizeDisabilityProfile(raw);
  return (
    DISABILITY_PROFILE_OPTIONS.find((opt) => opt.value === normalized) ||
    DISABILITY_PROFILE_OPTIONS[0]
  );
}

export function mapProfileToVulnerableCategory(
  raw?: string | null
): VulnerableCategory {
  if ((raw || "").trim().toUpperCase() === "FULL_WHEELCHAIR_OR_BLIND") {
    return "FULL_WHEELCHAIR_OR_BLIND";
  }
  if ((raw || "").trim().toUpperCase() === "ELDERLY_CANE_OR_DEAF") {
    return "ELDERLY_CANE_OR_DEAF";
  }
  if ((raw || "").trim().toUpperCase() === "MODERATE_VULNERABLE") {
    return "MODERATE_VULNERABLE";
  }
  return getDisabilityProfileMeta(raw).triageCategory;
}
