// lib/verify-fallback-chain.ts
import { MODEL_CANDIDATES } from "../app/api/audit/route";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ ASSERTION FAILED: ${message}`);
    process.exit(1);
  }
  console.log(`✅ ${message}`);
}

console.log("=== VERIFYING MODEL FALLBACK CHAIN CONFIGURATION ===");

// 1. Verifikasi urutan kandidat model
assert(MODEL_CANDIDATES.length >= 2, "Setidaknya ada 2 model kandidat");
assert(
  MODEL_CANDIDATES[0] === "gemini-3.5-flash-lite",
  `Model pertama harus 'gemini-3.5-flash-lite' (didapat: ${MODEL_CANDIDATES[0]})`
);
assert(
  MODEL_CANDIDATES[1] === "gemini-3.8-flash",
  `Model kedua harus 'gemini-3.8-flash' (didapat: ${MODEL_CANDIDATES[1]})`
);
assert(
  !MODEL_CANDIDATES.some((m) => m.includes("2.5")),
  "Tidak ada model seri 2.5 yang memicu error 404 deprecated"
);

console.log("=== ALL FALLBACK CHAIN CONFIG TESTS PASSED! ===");
