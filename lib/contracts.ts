// lib/contracts.ts
import { z } from "zod";
import { ALL_HAZARD_CODES, HazardCode, HazardCatalogItem, getHazardByCode } from "./hazard-catalog";

// 1. Kategori Kerentanan Individu (V_profile) & Profil Difabel Mode Warga
export const DisabilityProfileSchema = z.enum([
  "LANSIA",
  "KURSI_RODA",
  "TUNANETRA",
  "TUNARUNGU",
]);
export type DisabilityProfile = z.infer<typeof DisabilityProfileSchema>;

export const VulnerableCategorySchema = z.enum([
  "FULL_WHEELCHAIR_OR_BLIND",
  "ELDERLY_CANE_OR_DEAF",
  "MODERATE_VULNERABLE",
]);
export type VulnerableCategory = z.infer<typeof VulnerableCategorySchema>;

// 2. Zona Spasial
export const HazardZoneSchema = z.enum(["ZONE_INDOOR", "ZONE_OUTDOOR"]);
export type HazardZone = z.infer<typeof HazardZoneSchema>;

// 3. Kode Bahaya Tertutup (Closed-Vocabulary)
export const HazardCodeSchema = z.enum(ALL_HAZARD_CODES);

// 4. Deteksi Sensor AI (Zero-Hallucination: AI HANYA mengekstrak kode enum + confidence + bukti visual)
export const AiDetectedHazardSchema = z.preprocess(
  (val: any) => {
    if (val && typeof val === "object") {
      const rawCode = val.hazard_code || val.hazard_id;
      // Normalisasi jika kode ada di catalog (misal bed_under_glass_window -> BED_UNDER_GLASS_WINDOW)
      const catalogItem = typeof rawCode === "string" ? getHazardByCode(rawCode) : undefined;
      const normalizedCode = catalogItem?.code || rawCode;
      return { ...val, hazard_code: normalizedCode };
    }
    return val;
  },
  z.object({
    hazard_code: HazardCodeSchema,
    zone: HazardZoneSchema,
    confidence: z.number().min(0).max(1),
    visual_evidence: z.string().min(2, "Deskripsi bukti visual tidak boleh kosong"),
  })
);
export type AiDetectedHazard = z.infer<typeof AiDetectedHazardSchema>;

// Schema Respon Lengkap Sensor AI
export const AiSensorResponseSchema = z.object({
  detected_hazards: z.array(AiDetectedHazardSchema),
  spatial_observation_notes: z.string().default(""),
  family_action_plan: z.object({
    estimated_evacuation_minutes: z.number().int().positive().default(5),
    role_assignments: z.array(
      z.object({
        member_role: z.string(),
        specific_task: z.string(),
      })
    ).default([]),
    emergency_bag_essentials: z.array(z.string()).default([]),
  }),
  community_triage_metadata: z.object({
    public_dispatch_note: z.string().default(""),
  }),
});
export type AiSensorResponse = z.infer<typeof AiSensorResponseSchema>;

// 5. Human-in-the-Loop Confirmed Hazard (State interaktif pengguna)
export interface ConfirmedHazard {
  hazard_code: HazardCode;
  zone: HazardZone;
  confidence: number;
  visual_evidence: string;
  confirmed: boolean; // Dicek / di-uncheck oleh pengguna
  is_resolved: boolean; // Dicek jika bahaya sudah diperbaiki di rumah
  custom_user_note?: string;
  catalog_data: HazardCatalogItem; // Metadata resmi dari BNPB
}

// 6. Request Input Payload ke Endpoint Audit
export const AuditRequestSchema = z.object({
  zone1_indoor_image: z.string().min(10, "Foto Kamar Tidur (Zona 1) wajib diunggah"),
  zone2_outdoor_image: z.string().optional().nullable(),
  vulnerable_category: VulnerableCategorySchema.default("FULL_WHEELCHAIR_OR_BLIND"),
  healthy_helpers_count: z.number().int().min(0).max(10).default(0),
  resident_name: z.string().default("Warga Rentan"),
  neighborhood_id: z.string().default("RT 03 / RW 05"),
  household_id: z.string().optional().nullable(),
  family_code: z.string().optional().nullable(),
  user_note: z.string().optional().nullable(),
  street_address: z.string().optional().nullable(),
  latitude: z.number().optional().nullable(),
  longitude: z.number().optional().nullable(),
});
export type AuditRequest = z.infer<typeof AuditRequestSchema>;

// 7. Output Triage Engine (Hasil Perhitungan Deterministik Murni)
export type PriorityCategory = "CRITICAL_PRIORITY" | "HIGH_PRIORITY" | "MODERATE";

export interface TriageScoreBreakdown {
  vProfile: number; // Skor kerentanan individu (100 / 70 / 40)
  vProfileWeight: number; // 0.45
  vProfileWeighted: number;

  hRoom: number; // Skor bahaya ruangan (0 - 100)
  hRoomWeight: number; // 0.35
  hRoomWeighted: number;

  cDeficit: number; // Skor defisit pendamping (100 / 70 / 30)
  cDeficitWeight: number; // 0.20
  cDeficitWeighted: number;

  finalScore: number; // S_priority = 0.45*V + 0.35*H + 0.20*C
  priorityCategory: PriorityCategory;
  badgeLabel: string;
  badgeColor: "red" | "yellow" | "green";
  rationale: string;
}

export interface TriageResult {
  // Legacy direct access compatibility
  vProfile: number;
  hRoom: number;
  cDeficit: number;
  finalScore: number;
  priorityCategory: PriorityCategory;

  scores: TriageScoreBreakdown;
  activeHazards: ConfirmedHazard[];
  resolvedHazards: ConfirmedHazard[];
  unconfirmedHazards: ConfirmedHazard[];
  adaptive_sop: string[];
  public_dispatch_note: string;
  disability_profile?: DisabilityProfile;
  officialRecommendations: {
    hazard_code: HazardCode;
    hazard_name: string;
    risk_level: "HIGH" | "MEDIUM" | "LOW";
    official_mitigation: string;
    adaptive_tip?: string;
    quick_fix_time_estimate: string;
    visual_evidence: string;
    zone: HazardZone;
    is_resolved: boolean;
  }[];
}
