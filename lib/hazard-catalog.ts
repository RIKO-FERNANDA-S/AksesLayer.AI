// lib/hazard-catalog.ts
// CLOSED-VOCABULARY HAZARD CATALOG (Standard BNPB & Pedoman Evakuasi Inklusif)
// Semua nama, tingkat risiko, dan solusi mitigasi adalah DETERMINISTIK (bukan buatan LLM)

import type { DisabilityProfile } from "./disability-profile";

export type HazardZone = "ZONE_INDOOR" | "ZONE_OUTDOOR";
export type RiskLevel = "HIGH" | "MEDIUM" | "LOW";
export type HazardCategory = "EVACUATION_PATH" | "FALLING_OBJECT" | "MOBILITY_BARRIER" | "INFRASTRUCTURE";

export interface HazardCatalogItem {
  code: string;
  zone: HazardZone;
  name_id: string;
  risk_level: RiskLevel;
  weight: number; // HIGH = 30, MEDIUM = 15, LOW = 5
  category: HazardCategory;
  official_mitigation: string;
  quick_fix_time_estimate: string;
  adaptive_sop?: Partial<Record<DisabilityProfile, string>>;
}

export const HAZARD_CATALOG = {
  // === ZONE INDOOR (KAMAR TIDUR & AKSES KAMAR) ===
  HAZ_IN_WARDROBE_UNANCHORED: {
    code: "HAZ_IN_WARDROBE_UNANCHORED",
    zone: "ZONE_INDOOR",
    name_id: "Lemari pakaian tinggi tanpa angkur/penahan ke dinding",
    risk_level: "HIGH",
    weight: 30,
    category: "FALLING_OBJECT",
    official_mitigation: "Pasang siku plat besi (L-bracket) minimal ketebalan 3mm dengan sekrup fisher ke dinding bata di bagian atas lemari untuk mencegah roboh saat guncangan gempa.",
    quick_fix_time_estimate: "15-30 menit",
  },
  HAZ_IN_FLOOR_CLUTTER: {
    code: "HAZ_IN_FLOOR_CLUTTER",
    zone: "ZONE_INDOOR",
    name_id: "Serakan barang/kabel di lantai menghalangi gerak kursi roda atau tongkat",
    risk_level: "HIGH",
    weight: 30,
    category: "EVACUATION_PATH",
    official_mitigation: "Bersihkan dan relokasi seluruh barang/kabel dari lantai agar tercipta lorong bebas hambatan minimal lebar 90 cm dari ranjang hingga ke daun pintu.",
    quick_fix_time_estimate: "10-15 menit",
  },
  HAZ_IN_BED_EXIT_BLOCKED: {
    code: "HAZ_IN_BED_EXIT_BLOCKED",
    zone: "ZONE_INDOOR",
    name_id: "Sisi transfer tempat tidur sempit (<90 cm) atau terhimpit perabot",
    risk_level: "HIGH",
    weight: 30,
    category: "MOBILITY_BARRIER",
    official_mitigation: "Geser perabot di samping ranjang untuk menyediakan ruang transfer kursi roda paralel minimal 90x120 cm sehingga pendamping dapat memindahkan penghuni dengan aman.",
    quick_fix_time_estimate: "10 menit",
  },
  HAZ_IN_OVERHEAD_HEAVY: {
    code: "HAZ_IN_OVERHEAD_HEAVY",
    zone: "ZONE_INDOOR",
    name_id: "Benda berat/cermin gantung/pigura besar tepat di atas kepala tempat tidur",
    risk_level: "HIGH",
    weight: 30,
    category: "FALLING_OBJECT",
    official_mitigation: "Pindahkan pigura kaca, cermin berat, atau rak gantung dari atas kepala ranjang ke dinding yang jauh dari area tidur penghuni rentan.",
    quick_fix_time_estimate: "15 menit",
  },
  HAZ_IN_SLIPPERY_CARPET: {
    code: "HAZ_IN_SLIPPERY_CARPET",
    zone: "ZONE_INDOOR",
    name_id: "Karpet licin atau tepian karpet terlipat di jalur langkah",
    risk_level: "MEDIUM",
    weight: 15,
    category: "MOBILITY_BARRIER",
    official_mitigation: "Pasang perekat double-tape anti-slip di bawah sudut karpet atau gulung karpet untuk mencegah lansia tersandung atau roda kursi roda macet.",
    quick_fix_time_estimate: "5 menit",
  },
  HAZ_IN_ELECTRICAL_OVERLOAD: {
    code: "HAZ_IN_ELECTRICAL_OVERLOAD",
    zone: "ZONE_INDOOR",
    name_id: "Steker listrik bertumpuk di dekat kasur/sprei",
    risk_level: "MEDIUM",
    weight: 15,
    category: "INFRASTRUCTURE",
    official_mitigation: "Rapikan colokan kabel ke wadah kabel tertutup (cable box) dan jauhkan dari bahan kain yang mudah terbakar saat evakuasi darurat.",
    quick_fix_time_estimate: "10 menit",
  },

  // === KODE BARU ZONA 1 (KAMAR TIDUR) - BNPB & INKLUSIF ===
  BED_UNDER_GLASS_WINDOW: {
    code: "BED_UNDER_GLASS_WINDOW",
    zone: "ZONE_INDOOR",
    name_id: "Kasur tepat di bawah/menempel jendela kaca lebar (rawan pecahan kaca saat gempa)",
    risk_level: "HIGH",
    weight: 30,
    category: "FALLING_OBJECT",
    official_mitigation: "Geser posisi tempat tidur minimal 1 meter menjauhi jendela kaca lebar, atau pasang kaca film shatterproof dan tirai tebal penahan serpihan kaca saat guncangan.",
    quick_fix_time_estimate: "15 menit",
  },
  HAZ_IN_BED_UNDER_GLASS_WINDOW: {
    code: "HAZ_IN_BED_UNDER_GLASS_WINDOW",
    zone: "ZONE_INDOOR",
    name_id: "Kasur tepat di bawah/menempel jendela kaca lebar (rawan pecahan kaca saat gempa)",
    risk_level: "HIGH",
    weight: 30,
    category: "FALLING_OBJECT",
    official_mitigation: "Geser posisi tempat tidur minimal 1 meter menjauhi jendela kaca lebar, atau pasang kaca film shatterproof dan tirai tebal penahan serpihan kaca saat guncangan.",
    quick_fix_time_estimate: "15 menit",
  },
  LOW_FLOOR_MATTRESS: {
    code: "LOW_FLOOR_MATTRESS",
    zone: "ZONE_INDOOR",
    name_id: "Kasur diletakkan langsung di lantai tanpa dipan (menyulitkan lansia/disabilitas bangun cepat)",
    risk_level: "HIGH",
    weight: 30,
    category: "MOBILITY_BARRIER",
    official_mitigation: "Gunakan rangka dipan setinggi 45-50 cm (setara tinggi dudukan kursi roda) dan lengkapi dengan pegangan berdiri (bed rail) agar lansia atau penyandang disabilitas dapat bangun dan dievakuasi lebih cepat.",
    quick_fix_time_estimate: "30 menit / siapkan dipan",
  },
  HAZ_IN_LOW_FLOOR_MATTRESS: {
    code: "HAZ_IN_LOW_FLOOR_MATTRESS",
    zone: "ZONE_INDOOR",
    name_id: "Kasur diletakkan langsung di lantai tanpa dipan (menyulitkan lansia/disabilitas bangun cepat)",
    risk_level: "HIGH",
    weight: 30,
    category: "MOBILITY_BARRIER",
    official_mitigation: "Gunakan rangka dipan setinggi 45-50 cm (setara tinggi dudukan kursi roda) dan lengkapi dengan pegangan berdiri (bed rail) agar lansia atau penyandang disabilitas dapat bangun dan dievakuasi lebih cepat.",
    quick_fix_time_estimate: "30 menit / siapkan dipan",
  },
  OVERHEAD_UNSECURED_OBJECT: {
    code: "OVERHEAD_UNSECURED_OBJECT",
    zone: "ZONE_INDOOR",
    name_id: "Kipas gantung/rak/benda berat tepat di atas area tidur tanpa pengaman",
    risk_level: "HIGH",
    weight: 30,
    category: "FALLING_OBJECT",
    official_mitigation: "Pindahkan kipas gantung, rak ambalan dinding, atau cermin/lukisan berat dari atas area kasur ke dinding bebas yang aman dari risiko jatuhan saat gempa.",
    quick_fix_time_estimate: "20 menit",
  },
  HAZ_IN_OVERHEAD_UNSECURED_OBJECT: {
    code: "HAZ_IN_OVERHEAD_UNSECURED_OBJECT",
    zone: "ZONE_INDOOR",
    name_id: "Kipas gantung/rak/benda berat tepat di atas area tidur tanpa pengaman",
    risk_level: "HIGH",
    weight: 30,
    category: "FALLING_OBJECT",
    official_mitigation: "Pindahkan kipas gantung, rak ambalan dinding, atau cermin/lukisan berat dari atas area kasur ke dinding bebas yang aman dari risiko jatuhan saat gempa.",
    quick_fix_time_estimate: "20 menit",
  },

  // === ZONE OUTDOOR (TERAS & JALAN GANG/EVACUATION ROUTE) ===
  HAZ_OUT_STEP_NO_RAMP: {
    code: "HAZ_OUT_STEP_NO_RAMP",
    zone: "ZONE_OUTDOOR",
    name_id: "Terdapat undakan/tangga curam di pintu keluar tanpa papan landai (ramp) untuk kursi roda",
    risk_level: "HIGH",
    weight: 30,
    category: "MOBILITY_BARRIER",
    official_mitigation: "Sediakan papan ramp portabel (kemiringan maksimal 1:12) dari kayu tebal atau plat bordes di samping pintu keluar teras agar kursi roda/brankar dapat meluncur lancar.",
    quick_fix_time_estimate: "Siagakan papan (instant) / Buat permanen (1-2 hari)",
  },
  HIGH_STEP_NO_RAMP: {
    code: "HIGH_STEP_NO_RAMP",
    zone: "ZONE_OUTDOOR",
    name_id: "Terdapat undakan/tangga curam di pintu keluar tanpa papan landai (ramp) untuk kursi roda",
    risk_level: "HIGH",
    weight: 30,
    category: "MOBILITY_BARRIER",
    official_mitigation: "Sediakan papan ramp portabel (kemiringan maksimal 1:12) dari kayu tebal atau plat bordes di samping pintu keluar teras agar kursi roda/brankar dapat meluncur lancar.",
    quick_fix_time_estimate: "Siagakan papan (instant) / Buat permanen (1-2 hari)",
  },
  HAZ_OUT_HIGH_STEP_NO_RAMP: {
    code: "HAZ_OUT_HIGH_STEP_NO_RAMP",
    zone: "ZONE_OUTDOOR",
    name_id: "Terdapat undakan/tangga curam di pintu keluar tanpa papan landai (ramp) untuk kursi roda",
    risk_level: "HIGH",
    weight: 30,
    category: "MOBILITY_BARRIER",
    official_mitigation: "Sediakan papan ramp portabel (kemiringan maksimal 1:12) dari kayu tebal atau plat bordes di samping pintu keluar teras agar kursi roda/brankar dapat meluncur lancar.",
    quick_fix_time_estimate: "Siagakan papan (instant) / Buat permanen (1-2 hari)",
  },
  HAZ_OUT_POT_CLUTTER_GANG: {
    code: "HAZ_OUT_POT_CLUTTER_GANG",
    zone: "ZONE_OUTDOOR",
    name_id: "Barang/peralatan menumpuk menghalangi jalur keluar atau mempersempit akses gang",
    risk_level: "HIGH",
    weight: 30,
    category: "EVACUATION_PATH",
    official_mitigation: "Pindahkan barang, perabotan, atau pot tanaman ke tepi dinding sehingga jalur gang memiliki lebar bersih minimal 120 cm untuk akses evakuasi darurat.",
    quick_fix_time_estimate: "15 menit",
  },
  HAZ_OUT_OPEN_DRAINAGE: {
    code: "HAZ_OUT_OPEN_DRAINAGE",
    zone: "ZONE_OUTDOOR",
    name_id: "Got/saluran drainase terbuka di depan pintu tanpa penutup",
    risk_level: "HIGH",
    weight: 30,
    category: "INFRASTRUCTURE",
    official_mitigation: "Tutup saluran drainase dengan plat kisi besi atau penutup beton cor yang rata dengan permukaan jalan untuk mencegah roda terperosok saat panik.",
    quick_fix_time_estimate: "Pasang penutup kayu tebal sementara",
  },
  HAZ_OUT_VEHICLE_OBSTACLE: {
    code: "HAZ_OUT_VEHICLE_OBSTACLE",
    zone: "ZONE_OUTDOOR",
    name_id: "Sepeda motor atau gerobak diparkir melintang menghalangi pintu keluar",
    risk_level: "HIGH",
    weight: 30,
    category: "EVACUATION_PATH",
    official_mitigation: "Pindahkan parkir kendaraan ke sisi seberang jalur keluar dan pastikan jalan akses keluar rumah bebas dari rintangan 24 jam.",
    quick_fix_time_estimate: "5 menit",
  },
  HAZ_OUT_SLIPPERY_TILES: {
    code: "HAZ_OUT_SLIPPERY_TILES",
    zone: "ZONE_OUTDOOR",
    name_id: "Keramik teras luar licin saat basah/hujan tanpa jalur pemandu",
    risk_level: "MEDIUM",
    weight: 15,
    category: "MOBILITY_BARRIER",
    official_mitigation: "Pasang strip anti-slip bertekstur kasar pada pijakan keramik teras atau pasang karpet karet drainase berpori.",
    quick_fix_time_estimate: "15 menit",
  },
  HAZ_OUT_LOW_CANOPY_WIRES: {
    code: "HAZ_OUT_LOW_CANOPY_WIRES",
    zone: "ZONE_OUTDOOR",
    name_id: "Kabel menjuntai atau kanopi rendah di jalur keluar",
    risk_level: "LOW",
    weight: 5,
    category: "INFRASTRUCTURE",
    official_mitigation: "Ikat dan kencangkan kabel dengan klem kabel ke dinding pada ketinggian aman minimal 2.2 meter dari lantai.",
    quick_fix_time_estimate: "10 menit",
  },
  UNEVEN_SURFACE_OR_DEBRIS: {
    code: "UNEVEN_SURFACE_OR_DEBRIS",
    zone: "ZONE_OUTDOOR",
    name_id: "Lantai teras/gang rusak, berlubang, berpuing, atau ada besi/kawat mencuat",
    risk_level: "HIGH",
    weight: 30,
    category: "EVACUATION_PATH",
    official_mitigation: "Tambal permukaan lantai berlubang dengan semen instan dan bersihkan puing atau kawat mencuat agar jalur kursi roda dan tongkat rata dan aman.",
    quick_fix_time_estimate: "30 menit",
  },
  HAZ_OUT_UNEVEN_SURFACE_OR_DEBRIS: {
    code: "HAZ_OUT_UNEVEN_SURFACE_OR_DEBRIS",
    zone: "ZONE_OUTDOOR",
    name_id: "Lantai teras/gang rusak, berlubang, berpuing, atau ada besi/kawat mencuat",
    risk_level: "HIGH",
    weight: 30,
    category: "EVACUATION_PATH",
    official_mitigation: "Tambal permukaan lantai berlubang dengan semen instan dan bersihkan puing atau kawat mencuat agar jalur kursi roda dan tongkat rata dan aman.",
    quick_fix_time_estimate: "30 menit",
  },
} as const satisfies Record<string, HazardCatalogItem>;

export type HazardCode = keyof typeof HAZARD_CATALOG;

export const ALL_HAZARD_CODES = Object.keys(HAZARD_CATALOG) as [HazardCode, ...HazardCode[]];

export function getHazardByCode(code: string): HazardCatalogItem | undefined {
  if (!code || typeof code !== "string") return undefined;
  if (code in HAZARD_CATALOG) {
    return HAZARD_CATALOG[code as HazardCode];
  }
  // Normalisasi alias: cari versi tanpa prefix atau dengan prefix HAZ_IN_ / HAZ_OUT_
  const upper = code.trim().toUpperCase();
  if (upper in HAZARD_CATALOG) {
    return HAZARD_CATALOG[upper as HazardCode];
  }
  const stripped = upper.replace(/^HAZ_(IN|OUT)_/, "");
  if (stripped in HAZARD_CATALOG) {
    return HAZARD_CATALOG[stripped as HazardCode];
  }
  const withIn = `HAZ_IN_${stripped}`;
  if (withIn in HAZARD_CATALOG) {
    return HAZARD_CATALOG[withIn as HazardCode];
  }
  const withOut = `HAZ_OUT_${stripped}`;
  if (withOut in HAZARD_CATALOG) {
    return HAZARD_CATALOG[withOut as HazardCode];
  }
  return undefined;
}

const ADAPTIVE_SOP_BY_PROFILE_AND_CATEGORY: Record<
  DisabilityProfile,
  Record<HazardCategory, string>
> = {
  KURSI_RODA: {
    EVACUATION_PATH:
      "Sisakan lebar jalur bersih minimal 90 cm (setara lebar kursi roda + ruang putar) tanpa kabel atau barang di lantai.",
    MOBILITY_BARRIER:
      "Pasang papan miring (ramp) landai dan kosongkan ruang transfer minimal 90x120 cm agar kursi roda dapat langsung didorong.",
    FALLING_OBJECT:
      "Kaitkan lemari dan pindahkan benda gantung agar tidak roboh menutup jalur sempit kursi roda saat guncangan.",
    INFRASTRUCTURE:
      "Tutup celah lantai/saluran air dan rapikan kabel agar roda kursi roda tidak macet atau tersangkut saat darurat.",
  },
  TUNANETRA: {
    EVACUATION_PATH:
      "Pastikan lantai 100% bebas barang, kabel, atau pot yang dipindah mendadak agar jalur raba tongkat tetap aman dan hafal.",
    MOBILITY_BARRIER:
      "Berikan penanda bertekstur di tepi undakan atau pasang alas anti-slip agar kaki tidak tergelincir saat berjalan tanpa melihat.",
    FALLING_OBJECT:
      "Jauhkan perabot rawan jatuh atau pecahan kaca dari area ranjang agar tidak melukai saat meraba jalan keluar.",
    INFRASTRUCTURE:
      "Wajib tutup saluran got depan pintu dan ikat kabel tinggi agar tidak membahayakan pengguna tongkat putih.",
  },
  TUNARUNGU: {
    EVACUATION_PATH:
      "Jaga jalur keluar tetap terbuka dan pastikan pintu kamar tidak terhalang agar anggota keluarga bisa memberi sinyal visual langsung.",
    MOBILITY_BARRIER:
      "Atur letak ranjang menghadap pintu dan siapkan senter berkedip/lampu darurat di meja kasur sebagai penanda jika sirine berbunyi.",
    FALLING_OBJECT:
      "Amankan benda di atas tempat tidur dan lemari tinggi karena guncangan awal mungkin menjadi satu-satunya tanda bahaya.",
    INFRASTRUCTURE:
      "Rapikan colokan listrik dan pasang lampu darurat otomatis mati-lampu (emergency lamp) yang langsung menyala saat listrik padam.",
  },
  LANSIA: {
    EVACUATION_PATH:
      "Singkirkan benda kecil di lantai agar langkah lansia tetap stabil dan tidak tersandung saat berjalan terburu-buru.",
    MOBILITY_BARRIER:
      "Siapkan pegangan tangan, alas anti-slip, dan tinggi tempat tidur ideal agar lansia dapat bangun cepat tanpa kehilangan keseimbangan.",
    FALLING_OBJECT:
      "Kencangkan lemari ke dinding dan pindahkan benda berat di atas kasur agar lansia terlindungi selama guncangan awal.",
    INFRASTRUCTURE:
      "Pastikan penerangan jalur keluar terang serta tutup got depan pintu agar aman dilewati lansia bertongkat.",
  },
};

export function getAdaptiveSopForHazard(
  hazard: Pick<HazardCatalogItem, "category" | "adaptive_sop">,
  profile: DisabilityProfile
): string {
  return (
    hazard.adaptive_sop?.[profile] ||
    ADAPTIVE_SOP_BY_PROFILE_AND_CATEGORY[profile][hazard.category]
  );
}
