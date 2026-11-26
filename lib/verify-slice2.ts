// lib/verify-slice2.ts
// Test runner deterministik untuk memverifikasi Slice 2 (API Route /api/audit)

import { AuditRequestSchema, AiSensorResponseSchema } from "./contracts";
import { POST } from "../app/api/audit/route";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ ASSERTION FAILED: ${message}`);
    process.exit(1);
  }
  console.log(`✅ ${message}`);
}

async function runSlice2Verification() {
  console.log("=== RUNNING VERIFICATION FOR SLICE 2 (/api/audit) ===");

  // Simulasikan offline/fallback mode agar verifikasi berjalan deterministik & instan
  const originalApiKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  // 1. Verifikasi Validasi Zod AuditRequestSchema
  const validPayload = {
    zone1_indoor_image: "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
    zone2_outdoor_image: null,
    vulnerable_category: "FULL_WHEELCHAIR_OR_BLIND",
    healthy_helpers_count: 1,
    resident_name: "Bpk. Sutrisno",
    neighborhood_id: "RT 04 / RW 02",
  };
  const parsedRequest = AuditRequestSchema.safeParse(validPayload);
  assert(parsedRequest.success, "AuditRequestSchema berhasil memvalidasi payload valid");

  const invalidPayload = {
    // Missing zone1_indoor_image
    vulnerable_category: "FULL_WHEELCHAIR_OR_BLIND",
  };
  const parsedInvalid = AuditRequestSchema.safeParse(invalidPayload);
  assert(!parsedInvalid.success, "AuditRequestSchema berhasil menolak payload tanpa foto Kamar Tidur (Zona 1)");

  // 2. Verifikasi Respon POST Handler jika request tidak valid (Expected: status 400)
  const reqInvalid = new Request("http://localhost:3000/api/audit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  const resInvalid = await POST(reqInvalid);
  assert(resInvalid.status === 400, `POST dengan body kosong harus mengembalikan HTTP 400 (didapat: ${resInvalid.status})`);
  const jsonInvalid = await resInvalid.json();
  assert(Boolean(jsonInvalid.validation_errors), "Respon 400 menyertakan detail error validasi Zod");

  // 3. Verifikasi Respon POST Handler dengan payload valid (Fallback mode aktif jika no API key / offline)
  const reqValid = new Request("http://localhost:3000/api/audit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(validPayload),
  });
  const resValid = await POST(reqValid);
  assert(resValid.status === 200, `POST valid harus mengembalikan HTTP 200 (didapat: ${resValid.status})`);
  const jsonValid = await resValid.json();

  // 4. Verifikasi bahwa payload yang dikembalikan (baik live maupun fallback) 100% valid terhadap AiSensorResponseSchema
  const validatedAiOutput = AiSensorResponseSchema.safeParse(jsonValid);
  assert(validatedAiOutput.success, "Respon dari /api/audit lolos validasi AiSensorResponseSchema");
  assert(Array.isArray(jsonValid.detected_hazards), "Terdapat array detected_hazards");
  assert(jsonValid.detected_hazards.length > 0, "Daftar bahaya terisi minimal 1 item");
  assert(Boolean(jsonValid.meta), "Respon menyertakan objek metadata meta");
  assert(typeof jsonValid.meta?.usedModel === "string", "meta.usedModel terdefinisi");
  assert(typeof jsonValid.meta?.isFallback === "boolean", "meta.isFallback bertipe boolean");
  assert(Boolean(jsonValid.family_action_plan), "Terdapat family_action_plan deterministik");
  assert(Boolean(jsonValid.community_triage_metadata), "Terdapat community_triage_metadata");

  console.log("=== ALL SLICE 2 VERIFICATIONS PASSED SUCCESSFULLY! ===");
}

runSlice2Verification().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
