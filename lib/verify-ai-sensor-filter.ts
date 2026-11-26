// lib/verify-ai-sensor-filter.ts
// Test runner untuk memverifikasi 4 perubahan AI Sensor, Katalog BNPB, & Filter Deterministik

import { HAZARD_CATALOG, getHazardByCode } from "./hazard-catalog";
import { initializeConfirmedHazards, calculateDeterministicTriage } from "./triage-engine";
import { AiSensorResponseSchema, AiDetectedHazardSchema } from "./contracts";
import * as fs from "fs";
import * as path from "path";

function assert(condition: boolean, msg: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${msg}`);
    process.exit(1);
  }
  console.log(`✅ ${msg}`);
}

async function runVerification() {
  console.log("=== VERIFIKASI 4 PERUBAHAN AI SENSOR & KATALOG BNPB ===");

  // 1. Verifikasi Kode Baru di Katalog BNPB & SOP Bahasa Indonesia
  const expectedNewCodes = [
    "BED_UNDER_GLASS_WINDOW",
    "LOW_FLOOR_MATTRESS",
    "OVERHEAD_UNSECURED_OBJECT",
    "UNEVEN_SURFACE_OR_DEBRIS",
    "HIGH_STEP_NO_RAMP",
  ];

  for (const code of expectedNewCodes) {
    const item = getHazardByCode(code);
    assert(Boolean(item), `Kode baru '${code}' terdaftar dan dapat ditemukan di katalog`);
    assert(item!.risk_level === "HIGH", `Kode '${code}' memiliki bobot risiko HIGH`);
    assert(item!.weight === 30, `Kode '${code}' bernilai bobot 30`);
    assert(typeof item!.official_mitigation === "string" && item!.official_mitigation.length > 10, `Kode '${code}' memiliki SOP mitigasi resmi BNPB dalam Bahasa Indonesia`);
  }

  // Verifikasi label umum untuk barang menumpuk (tidak hanya pot tanaman)
  const potClutter = getHazardByCode("HAZ_OUT_POT_CLUTTER_GANG");
  assert(Boolean(potClutter), "HAZ_OUT_POT_CLUTTER_GANG terdaftar");
  assert(potClutter!.name_id.includes("Barang/peralatan menumpuk"), "Label HAZ_OUT_POT_CLUTTER_GANG telah diperluas ke Barang/peralatan menumpuk");

  // 2. Verifikasi Konten System Prompt Anti-Halusinasi & Anti Forced-Mapping di app/api/audit/route.ts
  const routeContent = fs.readFileSync(path.join(process.cwd(), "app/api/audit/route.ts"), "utf-8");
  assert(routeContent.includes("STRICT GROUNDING"), "Prompt memiliki klausul STRICT GROUNDING");
  assert(routeContent.includes("DILARANG KERAS memaksakan temuan"), "Prompt melarang forced-mapping ke kode lain yang mirip");
  assert(routeContent.includes("EMPTY ARRAY ALLOWED"), "Prompt memiliki klausul EMPTY ARRAY ALLOWED []");
  assert(routeContent.includes("0.75"), "Prompt menetapkan batas ambang keyakinan confidence >= 0.75");
  assert(routeContent.includes("Bahasa Indonesia sehari-hari"), "Prompt mewajibkan visual_evidence dalam Bahasa Indonesia sehari-hari");

  // 3. Verifikasi Decoding Parameter (temperature: 0.1)
  assert(routeContent.includes("temperature: 0.1"), "Gemini API dikonfigurasi dengan temperature: 0.1 murni");

  // 4. Verifikasi Filter Deterministik (Confidence < 0.75 & hazard_id tidak terdaftar)
  const sampleDetections = [
    {
      hazard_code: "BED_UNDER_GLASS_WINDOW",
      zone: "ZONE_INDOOR" as const,
      confidence: 0.92, // Valid & lolos
      visual_evidence: "Kasur menempel langsung pada jendela kaca besar di sisi barat.",
    },
    {
      hazard_code: "HAZ_IN_WARDROBE_UNANCHORED",
      zone: "ZONE_INDOOR" as const,
      confidence: 0.55, // DIBAWAH 0.75: Wajib dibuang
      visual_evidence: "Lemari tidak terpasang siku.",
    },
    {
      hazard_code: "KODE_PALSU_TIDAK_ADA" as any,
      zone: "ZONE_INDOOR" as const,
      confidence: 0.99, // KODE TIDAK RESMI: Wajib dibuang
      visual_evidence: "Ini kode karangan halusinasi.",
    },
  ];

  const confirmed = initializeConfirmedHazards(sampleDetections);
  assert(confirmed.length === 1, `Filter deterministik membuang 2 deteksi bermasalah, menyisakan ${confirmed.length} item valid`);
  assert(confirmed[0].hazard_code === "BED_UNDER_GLASS_WINDOW", "Item valid yang tersisa adalah BED_UNDER_GLASS_WINDOW");

  // Verifikasi kalkulasi triage hanya memperhitungkan item valid
  const triage = calculateDeterministicTriage({
    category: "FULL_WHEELCHAIR_OR_BLIND",
    confirmedHazards: confirmed,
    healthyHelpersCount: 1,
  });

  // V_profile: 100 * 0.45 = 45.0
  // H_room: 30 (dari 1 item valid) * 0.35 = 10.5
  // C_deficit: 70 * 0.20 = 14.0
  // Total: 45.0 + 10.5 + 14.0 = 69.5
  assert(triage.hRoom === 30, `Skor H_room harus tepat 30 (didapat: ${triage.hRoom})`);
  assert(triage.finalScore === 69.5, `Final score harus 69.5 (didapat: ${triage.finalScore})`);

  // Verifikasi normalisasi hazard_id -> hazard_code pada schema Zod
  const rawWithHazardId = {
    hazard_id: "BED_UNDER_GLASS_WINDOW",
    zone: "ZONE_INDOOR",
    confidence: 0.88,
    visual_evidence: "Kasur berada persis di bawah jendela kaca.",
  };
  const parsed = AiDetectedHazardSchema.safeParse(rawWithHazardId);
  assert(parsed.success, "Schema berhasil menormalisasi input berformat hazard_id");

  console.log("=== SEMUA 4 VERIFIKASI BERHASIL LOLOS DENGAN SEMPURNA! ===");
}

runVerification().catch((err) => {
  console.error("Error:", err);
  process.exit(1);
});
