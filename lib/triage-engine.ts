// lib/triage-engine.ts
// DETERMINISTIC TRIAGE ENGINE (HAKIM DETERMINISTIK MURNI)
// Formula: S_priority = (0.45 * V_profile) + (0.35 * H_room) + (0.20 * C_deficit)
// ZERO-HALLUCINATION: 100% dihitung oleh kode TypeScript, bukan oleh AI.

import {
  ConfirmedHazard,
  DisabilityProfile,
  PriorityCategory,
  TriageResult,
  TriageScoreBreakdown,
  VulnerableCategory,
  AiDetectedHazard,
} from "./contracts";
import {
  getAdaptiveSopForHazard,
  getHazardByCode,
  HazardCode,
} from "./hazard-catalog";
import {
  getDisabilityProfileMeta,
  mapProfileToVulnerableCategory,
  normalizeDisabilityProfile,
} from "./disability-profile";

export type {
  ConfirmedHazard,
  PriorityCategory,
  TriageResult,
  TriageScoreBreakdown,
  VulnerableCategory,
  AiDetectedHazard,
};

// Backward-compatibility interfaces for legacy POC references
export interface DetectedHazard {
  object_or_area: string;
  risk_level: "HIGH" | "MEDIUM" | "LOW";
  reason: string;
  quick_fix_action: string;
  is_resolved?: boolean;
  hazard_code?: string;
}

export interface MitigationPlanOutput {
  detected_hazards: DetectedHazard[];
  family_action_plan: {
    estimated_evacuation_minutes: number;
    role_assignments: Array<{
      member_role: string;
      specific_task: string;
    }>;
    emergency_bag_essentials: string[];
  };
  community_triage_metadata: {
    public_dispatch_note: string;
  };
}

// Peta Skor Kerentanan Individu (V_profile)
export const V_PROFILE_WEIGHTS: Record<VulnerableCategory, number> = {
  FULL_WHEELCHAIR_OR_BLIND: 100, // Disabilitas pengguna kursi roda permanen atau tunanetra total
  ELDERLY_CANE_OR_DEAF: 70,       // Lansia dengan tongkat/walker atau tunarungu
  MODERATE_VULNERABLE: 40,        // Kerentanan sedang (anak-anak, ibu hamil trisemester awal)
};

/**
 * Mengubah deteksi mentah dari sensor AI menjadi objek ConfirmedHazard dengan metadata katalog resmi BNPB.
 */
export function initializeConfirmedHazards(
  aiDetections: AiDetectedHazard[]
): ConfirmedHazard[] {
  // Filter Deterministik: Buang otomatis deteksi dengan confidence < 0.75 atau hazard yang tidak terdaftar di katalog resmi
  const validDetections = (aiDetections || []).filter((detection: any) => {
    const rawCode = detection.hazard_code || (detection as any).hazard_id;
    const catalogItem = getHazardByCode(rawCode);
    const hasCatalog = catalogItem !== undefined;
    const hasHighConfidence =
      typeof detection.confidence === "number" && detection.confidence >= 0.75;
    return hasCatalog && hasHighConfidence;
  });

  return validDetections.map((detection: any) => {
    const rawCode = detection.hazard_code || (detection as any).hazard_id;
    const catalogItem = getHazardByCode(rawCode) || {
      code: rawCode,
      zone: detection.zone,
      name_id: rawCode,
      risk_level: "MEDIUM" as const,
      weight: 15,
      category: "EVACUATION_PATH" as const,
      official_mitigation: "Singkirkan rintangan dari jalur evakuasi.",
      quick_fix_time_estimate: "15 menit",
    };

    return {
      hazard_code: (catalogItem?.code || rawCode) as HazardCode,
      zone: detection.zone,
      confidence: detection.confidence,
      visual_evidence: detection.visual_evidence,
      confirmed: true, // Default aktif terkonfirmasi saat AI pertama kali mendeteksi
      is_resolved: false, // Default belum diperbaiki
      catalog_data: catalogItem,
    };
  });
}

/**
 * Menghitung skor triage deterministik dan prioritas evakuasi.
 * Mendukung pemanggilan format objek (baru) maupun 3 argumen posisional (legacy POC).
 */
export function calculateDeterministicTriage(
  paramsOrCategory:
    | {
        category: VulnerableCategory;
        confirmedHazards: ConfirmedHazard[];
        healthyHelpersCount: number;
        disabilityProfile?: string;
      }
    | VulnerableCategory,
  legacyHazards?: any[],
  legacyHelpers?: number
): TriageResult {
  let category: VulnerableCategory;
  let confirmedHazards: ConfirmedHazard[];
  let healthyHelpersCount: number;
  let disabilityProfile: DisabilityProfile;

  if (typeof paramsOrCategory === "object" && paramsOrCategory !== null) {
    disabilityProfile = paramsOrCategory.disabilityProfile
      ? normalizeDisabilityProfile(paramsOrCategory.disabilityProfile)
      : paramsOrCategory.category === "ELDERLY_CANE_OR_DEAF"
      ? "LANSIA"
      : "KURSI_RODA";
    category = paramsOrCategory.disabilityProfile
      ? mapProfileToVulnerableCategory(paramsOrCategory.disabilityProfile)
      : paramsOrCategory.category;
    confirmedHazards = paramsOrCategory.confirmedHazards;
    healthyHelpersCount = paramsOrCategory.healthyHelpersCount;
  } else {
    category = paramsOrCategory;
    disabilityProfile =
      paramsOrCategory === "ELDERLY_CANE_OR_DEAF" ? "LANSIA" : "KURSI_RODA";
    healthyHelpersCount = legacyHelpers ?? 0;
    // Map legacy detected hazards if needed
    confirmedHazards = (legacyHazards || []).map((h: any) => ({
      hazard_code: h.hazard_code || "HAZ_IN_FLOOR_CLUTTER",
      zone: h.zone || "ZONE_INDOOR",
      confidence: 0.9,
      visual_evidence: h.reason || h.object_or_area || "Terdeteksi rintangan",
      confirmed: h.confirmed ?? true,
      is_resolved: h.is_resolved ?? false,
      catalog_data: {
        code: h.hazard_code || "HAZ_IN_FLOOR_CLUTTER",
        zone: h.zone || "ZONE_INDOOR",
        name_id: h.object_or_area || "Rintangan evakuasi",
        risk_level: h.risk_level || "MEDIUM",
        weight: h.risk_level === "HIGH" ? 30 : h.risk_level === "MEDIUM" ? 15 : 5,
        category: "EVACUATION_PATH",
        official_mitigation: h.quick_fix_action || "Singkirkan rintangan",
        quick_fix_time_estimate: "15 menit",
      },
    }));
  }

  // 1. Skor Kerentanan Individu (V_profile - Bobot 45%)
  const vProfile = V_PROFILE_WEIGHTS[category] ?? 70;
  const vProfileWeight = 0.45;
  const vProfileWeighted = Number((vProfile * vProfileWeight).toFixed(2));

  // 2. Filter status bahaya (Human-in-the-Loop & Before-After Verification)
  // Filter Deterministik: Hanya bahaya yang terdaftar di katalog resmi dan confidence >= 0.75 yang dapat diproses
  const activeHazards: ConfirmedHazard[] = [];
  const resolvedHazards: ConfirmedHazard[] = [];
  const unconfirmedHazards: ConfirmedHazard[] = [];

  for (const item of confirmedHazards) {
    const rawCode = item.hazard_code || (item as any).hazard_id;
    const catalogItem = getHazardByCode(rawCode) || item.catalog_data;
    // Buang otomatis jika tidak terdaftar di katalog resmi
    if (!catalogItem) continue;
    // Buang otomatis jika confidence di bawah 0.75
    if (typeof item.confidence === "number" && item.confidence < 0.75) continue;

    if (!item.confirmed) {
      unconfirmedHazards.push(item);
    } else if (item.is_resolved) {
      resolvedHazards.push(item);
    } else {
      activeHazards.push(item);
    }
  }

  // 3. Skor Bahaya Ruangan (H_room - Bobot 35%)
  // Hanya menghitung bahaya yang dikonfirmasi pengguna DAN belum diperbaiki (!is_resolved)
  const rawRoomScore = activeHazards.reduce((sum, item) => {
    const catalogItem = getHazardByCode(item.hazard_code) || item.catalog_data;
    const weight = catalogItem?.weight ?? 15;
    return sum + weight;
  }, 0);

  const hRoom = Math.min(100, rawRoomScore);
  const hRoomWeight = 0.35;
  const hRoomWeighted = Number((hRoom * hRoomWeight).toFixed(2));

  // 4. Defisit Pendamping (C_deficit - Bobot 20%)
  // Semakin sedikit pendamping sehat di rumah, semakin tinggi defisitnya
  let cDeficit = 30; // 2 pendamping atau lebih = kapasitas relatif aman
  if (healthyHelpersCount <= 0) {
    cDeficit = 100; // Defisit absolut: tidak ada yang membantu saat evakuasi darurat
  } else if (healthyHelpersCount === 1) {
    cDeficit = 70;  // Defisit tinggi: hanya 1 orang, rawan kelelahan/cedera saat transfer
  }
  const cDeficitWeight = 0.20;
  const cDeficitWeighted = Number((cDeficit * cDeficitWeight).toFixed(2));

  // 5. Rumus Akhir S_priority = (0.45 * V_profile) + (0.35 * H_room) + (0.20 * C_deficit)
  const rawFinalScore = vProfileWeighted + hRoomWeighted + cDeficitWeighted;
  const finalScore = Number(rawFinalScore.toFixed(1));

  // 6. Penentuan Kategori Prioritas Deterministik
  let priorityCategory: PriorityCategory = "MODERATE";
  let badgeLabel = "Prioritas Rendah / Pemantauan Mandiri";
  let badgeColor: "red" | "yellow" | "green" = "green";
  let rationale = "Tingkat kerentanan dan rintangan fisik masih dalam batas penanganan mandiri keluarga.";

  if (finalScore >= 75) {
    priorityCategory = "CRITICAL_PRIORITY";
    badgeLabel = "PRIORITAS KRITIS (Merah) - Evakuasi Utama";
    badgeColor = "red";
    rationale = "Kombinasi kerentanan berat, rintangan fisik tinggi, dan minimnya pendamping membutuhkan intervensi penyelamat BPBD/Relawan RT segera saat sirine berbunyi.";
  } else if (finalScore >= 50) {
    priorityCategory = "HIGH_PRIORITY";
    badgeLabel = "PRIORITAS TINGGI (Kuning) - Perlu Pendampingan Khusus";
    badgeColor = "yellow";
    rationale = "Terdapat rintangan spasial signifikan atau keterbatasan pendamping yang memerlukan kesiapsiagaan tim tanggap bencana lingkungan RT.";
  }

  const scores: TriageScoreBreakdown = {
    vProfile,
    vProfileWeight,
    vProfileWeighted,
    hRoom,
    hRoomWeight,
    hRoomWeighted,
    cDeficit,
    cDeficitWeight,
    cDeficitWeighted,
    finalScore,
    priorityCategory,
    badgeLabel,
    badgeColor,
    rationale,
  };

  // 7. Bangun Rekomendasi Resmi BNPB & SOP Adaptif Difabel (Deterministik)
  const profileMeta = getDisabilityProfileMeta(disabilityProfile);
  const officialRecommendations = activeHazards.map((hazard) => {
    const catalog = getHazardByCode(hazard.hazard_code) || hazard.catalog_data;
    const adaptiveTip = catalog
      ? getAdaptiveSopForHazard(catalog, disabilityProfile)
      : undefined;
    return {
      hazard_code: hazard.hazard_code,
      hazard_name: catalog?.name_id || hazard.hazard_code,
      risk_level: catalog?.risk_level || "MEDIUM",
      official_mitigation: catalog?.official_mitigation || "Singkirkan rintangan dari jalur evakuasi.",
      adaptive_tip: adaptiveTip,
      quick_fix_time_estimate: catalog?.quick_fix_time_estimate || "15 menit",
      visual_evidence: hazard.visual_evidence,
      zone: hazard.zone,
      is_resolved: hazard.is_resolved,
    };
  });

  // Gabungkan SOP adaptif khusus profil difabel dengan saran spesifik temuan aktif (maksimal 5 poin unik)
  const adaptiveSopSet = new Set<string>();
  for (const rec of officialRecommendations) {
    if (rec.adaptive_tip) adaptiveSopSet.add(rec.adaptive_tip);
  }
  for (const baseRule of profileMeta.baseAdaptiveSop) {
    adaptiveSopSet.add(baseRule);
  }
  const adaptive_sop = Array.from(adaptiveSopSet).slice(0, 5);

  // Instruksi taktis relawan RT (non-sensitif, tanpa membocorkan data medis pribadi)
  const hasStepBarrier = activeHazards.some((h) =>
    String(h.hazard_code).includes("STEP_NO_RAMP")
  );
  const helperSummary =
    healthyHelpersCount <= 0
      ? "Penghuni berisiko sendiri di rumah; prioritaskan penjemputan awal."
      : healthyHelpersCount === 1
      ? "Hanya 1 pendamping di rumah; butuh bantuan tambahan relawan."
      : "Tersedia 2+ pendamping di rumah.";
  const barrierSummary = hasStepBarrier
    ? " Bawa papan miring (ramp) portabel karena terdapat undakan pintu."
    : "";
  const public_dispatch_note = `${profileMeta.volunteerDispatchNote} ${helperSummary}${barrierSummary}`;

  return {
    vProfile,
    hRoom,
    cDeficit,
    finalScore,
    priorityCategory,
    scores,
    activeHazards,
    resolvedHazards,
    unconfirmedHazards,
    adaptive_sop,
    public_dispatch_note,
    disability_profile: disabilityProfile,
    officialRecommendations,
  };
}
