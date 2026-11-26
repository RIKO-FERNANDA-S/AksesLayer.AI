// lib/verify-slice1.ts
// Test runner deterministik untuk memverifikasi Slice 1

import { HAZARD_CATALOG, ALL_HAZARD_CODES, getHazardByCode } from "./hazard-catalog";
import {
  AiSensorResponseSchema,
  AuditRequestSchema,
  VulnerableCategory,
} from "./contracts";
import {
  calculateDeterministicTriage,
  initializeConfirmedHazards,
} from "./triage-engine";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ ASSERTION FAILED: ${message}`);
    process.exit(1);
  }
  console.log(`✅ ${message}`);
}

console.log("=== RUNNING VERIFICATION FOR SLICE 1 ===");

// 1. Verifikasi Katalog Bahaya BNPB
assert(ALL_HAZARD_CODES.length === 12, `Total katalog ada 12 item (didapat: ${ALL_HAZARD_CODES.length})`);
const wardrobeItem = getHazardByCode("HAZ_IN_WARDROBE_UNANCHORED");
assert(wardrobeItem?.risk_level === "HIGH", "Lemari tanpa angkur berisiko HIGH");
assert(wardrobeItem?.weight === 30, "Bobot HIGH adalah 30");

// 2. Verifikasi Schema Zod Sensor AI
const mockAiSensorOutput = {
  detected_hazards: [
    {
      hazard_code: "HAZ_IN_WARDROBE_UNANCHORED",
      zone: "ZONE_INDOOR",
      confidence: 0.94,
      visual_evidence: "Lemari kayu 2 pintu tinggi di sisi kiri ranjang tanpa siku penahan dinding.",
    },
    {
      hazard_code: "HAZ_OUT_STEP_NO_RAMP",
      zone: "ZONE_OUTDOOR",
      confidence: 0.88,
      visual_evidence: "Teras depan memiliki 2 undakan setinggi 25cm tanpa ramp bidang miring.",
    },
  ],
  spatial_observation_notes: "Kamar sempit dengan lemari besar di samping tempat tidur.",
  family_action_plan: {
    estimated_evacuation_minutes: 6,
    role_assignments: [
      { member_role: "Pendamping Utama", specific_task: "Bantu transfer ke kursi roda" },
    ],
    emergency_bag_essentials: ["Obat rutin 7 hari", "KTP dan Kartu BPJS"],
  },
  community_triage_metadata: {
    public_dispatch_note: "Prioritas evakuasi kursi roda, akses teras bertangga.",
  },
};

const parsedAi = AiSensorResponseSchema.safeParse(mockAiSensorOutput);
assert(parsedAi.success, "Schema AiSensorResponse berhasil memvalidasi payload sensor AI");

// Test invalid closed-vocabulary hazard code rejected
const invalidAi = AiSensorResponseSchema.safeParse({
  ...mockAiSensorOutput,
  detected_hazards: [
    {
      hazard_code: "HAZ_MADE_UP_HALLUCINATION",
      zone: "ZONE_INDOOR",
      confidence: 0.9,
      visual_evidence: "Barang aneh",
    },
  ],
});
assert(!invalidAi.success, "Schema AiSensorResponse berhasil menolak kode bahaya di luar katalog enum (Anti-Hallucination)");

// 3. Verifikasi Engine Deterministik (S_priority)
// Kasus A: Disabilitas Kursi Roda (100) + 2 Bahaya HIGH (30+30=60) + 0 Pendamping (100)
// S_priority = (0.45 * 100) + (0.35 * 60) + (0.20 * 100)
//            = 45 + 21 + 20 = 86.0 -> CRITICAL_PRIORITY
if (parsedAi.success) {
  const confirmedList = initializeConfirmedHazards(parsedAi.data.detected_hazards);
  assert(confirmedList.length === 2, "2 bahaya berhasil diinisialisasi ke confirmed hazards");

  const triageA = calculateDeterministicTriage({
    category: "FULL_WHEELCHAIR_OR_BLIND",
    confirmedHazards: confirmedList,
    healthyHelpersCount: 0,
  });

  assert(triageA.scores.vProfile === 100, `V_profile kursi roda harus 100 (didapat: ${triageA.scores.vProfile})`);
  assert(triageA.scores.hRoom === 60, `H_room (2 bahaya HIGH = 30+30) harus 60 (didapat: ${triageA.scores.hRoom})`);
  assert(triageA.scores.cDeficit === 100, `C_deficit 0 pendamping harus 100 (didapat: ${triageA.scores.cDeficit})`);
  assert(triageA.scores.finalScore === 86.0, `Skor akhir harus 86.0 (didapat: ${triageA.scores.finalScore})`);
  assert(triageA.scores.priorityCategory === "CRITICAL_PRIORITY", "Kategori harus CRITICAL_PRIORITY");
  assert(triageA.scores.badgeColor === "red", "Warna badge harus red");
  assert(triageA.officialRecommendations.length === 2, "Ada 2 rekomendasi resmi BNPB");

  // Kasus B: Human-in-the-Loop: Pengguna uncheck 1 bahaya (false alarm)
  // Hanya tersisa 1 bahaya (30)
  confirmedList[1].confirmed = false;
  const triageB = calculateDeterministicTriage({
    category: "FULL_WHEELCHAIR_OR_BLIND",
    confirmedHazards: confirmedList,
    healthyHelpersCount: 0,
  });
  // S_priority = 45 + (0.35 * 30) + 20 = 45 + 10.5 + 20 = 75.5
  assert(triageB.scores.hRoom === 30, `H_room setelah 1 di-uncheck harus 30 (didapat: ${triageB.scores.hRoom})`);
  assert(triageB.scores.finalScore === 75.5, `Skor akhir setelah uncheck harus 75.5 (didapat: ${triageB.scores.finalScore})`);
  assert(triageB.unconfirmedHazards.length === 1, "1 hazard tercatat di unconfirmedHazards");

  // Kasus C: Before-After Verification: Pengguna memperbaiki lemari (is_resolved = true) & ada 2 pendamping
  confirmedList[0].is_resolved = true;
  const triageC = calculateDeterministicTriage({
    category: "ELDERLY_CANE_OR_DEAF", // 70
    confirmedHazards: confirmedList,
    healthyHelpersCount: 2, // 30
  });
  // S_priority = (0.45 * 70) + (0.35 * 0) + (0.20 * 30) = 31.5 + 0 + 6 = 37.5 -> MODERATE
  assert(triageC.scores.hRoom === 0, `H_room setelah resolved harus 0 (didapat: ${triageC.scores.hRoom})`);
  assert(triageC.scores.cDeficit === 30, `C_deficit 2 pendamping harus 30 (didapat: ${triageC.scores.cDeficit})`);
  assert(triageC.scores.finalScore === 37.5, `Skor akhir setelah mitigasi tuntas harus 37.5 (didapat: ${triageC.scores.finalScore})`);
  assert(triageC.scores.priorityCategory === "MODERATE", "Kategori harus turun ke MODERATE");
  assert(triageC.scores.badgeColor === "green", "Warna badge harus green");
  assert(triageC.resolvedHazards.length === 1, "1 hazard tercatat di resolvedHazards");
}

console.log("=== ALL SLICE 1 TESTS PASSED SUCCESSFULLY! ===");
