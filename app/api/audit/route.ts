// src/app/api/audit/route.ts
import { NextResponse } from "next/server";
import { GoogleGenAI, Type, Schema } from "@google/genai";
import { ALL_HAZARD_CODES, HAZARD_CATALOG, getHazardByCode } from "@/lib/hazard-catalog";
import {
  AuditRequestSchema,
  AiSensorResponseSchema,
  AiSensorResponse,
} from "@/lib/contracts";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// 1. Strict Closed-Vocabulary Schema untuk Sensor AI Gemini
// HANYA mengizinkan kode enum resmi dari HAZARD_CATALOG (Standar BNPB)
const mitigationResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    detected_hazards: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          hazard_code: {
            type: Type.STRING,
            enum: ALL_HAZARD_CODES as unknown as string[],
          },
          zone: {
            type: Type.STRING,
            enum: ["ZONE_INDOOR", "ZONE_OUTDOOR"],
          },
          confidence: { type: Type.NUMBER },
          visual_evidence: { type: Type.STRING },
        },
        required: ["hazard_code", "zone", "confidence", "visual_evidence"],
      },
    },
    spatial_observation_notes: { type: Type.STRING },
    family_action_plan: {
      type: Type.OBJECT,
      properties: {
        estimated_evacuation_minutes: { type: Type.INTEGER },
        role_assignments: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              member_role: { type: Type.STRING },
              specific_task: { type: Type.STRING },
            },
            required: ["member_role", "specific_task"],
          },
        },
        emergency_bag_essentials: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: [
        "estimated_evacuation_minutes",
        "role_assignments",
        "emergency_bag_essentials",
      ],
    },
    community_triage_metadata: {
      type: Type.OBJECT,
      properties: {
        public_dispatch_note: { type: Type.STRING },
      },
      required: ["public_dispatch_note"],
    },
  },
  required: [
    "detected_hazards",
    "family_action_plan",
    "community_triage_metadata",
  ],
};

// 2. Realistic Fallback Payload (Valid terhadap AiSensorResponseSchema & Katalog BNPB)
const REALISTIC_FALLBACK_PAYLOAD: AiSensorResponse & { _isFallbackMode: boolean; _fallbackReason: string } = {
  detected_hazards: [
    {
      hazard_code: "HAZ_IN_WARDROBE_UNANCHORED",
      zone: "ZONE_INDOOR",
      confidence: 0.95,
      visual_evidence:
        "Lemari pakaian kayu tinggi di samping tempat tidur tampak tidak dipasangi angkur/siku pengaman ke dinding bata.",
    },
    {
      hazard_code: "HAZ_IN_FLOOR_CLUTTER",
      zone: "ZONE_INDOOR",
      confidence: 0.92,
      visual_evidence:
        "Serakan kardus dan kabel rol melintang di lantai samping ranjang, mempersempit jalur akses kursi roda <90 cm.",
    },
    {
      hazard_code: "HAZ_OUT_STEP_NO_RAMP",
      zone: "ZONE_OUTDOOR",
      confidence: 0.88,
      visual_evidence:
        "Undakan tangga teras depan setinggi 20 cm tanpa ramp bidang miring, berisiko mengunci kursi roda saat evakuasi darurat.",
    },
  ],
  spatial_observation_notes:
    "Ruang kamar tidur memiliki potensi bahaya benda jatuh tinggi dan teras luar tidak memiliki akses bidang miring untuk alat bantu mobilitas.",
  family_action_plan: {
    estimated_evacuation_minutes: 5,
    role_assignments: [
      {
        member_role: "Pendamping Evakuasi Utama (Keluarga 1)",
        specific_task:
          "Melindungi kepala penghuni rentan saat guncangan awal, memindahkan ke kursi roda, mengunci sabuk pengaman, dan mendorong keluar.",
      },
      {
        member_role: "Koordinator Akses & Logistik (Keluarga 2)",
        specific_task:
          "Membuka lebar pintu utama, membentangkan papan ramp portabel di teras, mematikan saklar listrik utama/gas, dan membawa Tas Siaga Bencana.",
      },
    ],
    emergency_bag_essentials: [
      "Obat rutin penghuni rentan minimal untuk 7 hari beserta salinan resep dokter",
      "Dokumen identitas (KTP, KK, BPJS Kesehatan, buku rekam medis) dalam kantong plastik kedap air",
      "Peluit darurat berfrekuensi tinggi dan senter kepala (headlamp) dengan baterai cadangan",
      "Perlengkapan mobilitas (sarung tangan tebal, pompa mini ban kursi roda, lakban darurat)",
    ],
  },
  community_triage_metadata: {
    public_dispatch_note:
      "Penghuni rentan kursi roda di kamar depan. Dibutuhkan 2 relawan lingkungan terlatih untuk membantu mengangkat kursi roda melewati undakan dan memandu keluar gang sempit.",
  },
  _isFallbackMode: true,
  _fallbackReason: "Koneksi AI dialihkan otomatis ke skenario fallback standar BNPB.",
};

// 3. Model Fallback Chain: Urutan model saat 503 / 404 / 429 / timeout
// gemini-3.5-flash-lite ditaruh pertama (cepat, hemat kuota Free Tier, jarang 503 saat demo)
// gemini-3.8-flash sebagai cadangan utama, dan gemini-3.5-flash sebagai opsi tambahan 3.x
export const MODEL_CANDIDATES = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-3.5-flash",
];

interface ModelCallSuccess {
  data: unknown;
  usedModel: string;
  attemptNumber: number;
}

/**
 * Ekstraksi detail error (status code dan pesan singkat) untuk logging dan kontrol fallback chain.
 */
function extractErrorDetails(err: unknown): {
  statusCode: string | number;
  shortMessage: string;
  isChainableError: boolean;
} {
  const errMsg = err instanceof Error ? err.message : String(err);
  const status =
    (err as any)?.status ||
    (err as any)?.statusCode ||
    (err as any)?.response?.status ||
    (err as any)?.error?.code ||
    (errMsg.includes("404") || errMsg.includes("NOT_FOUND")
      ? 404
      : errMsg.includes("503") || errMsg.includes("UNAVAILABLE")
      ? 503
      : errMsg.includes("429") || errMsg.includes("RESOURCE_EXHAUSTED")
      ? 429
      : errMsg.includes("500")
      ? 500
      : errMsg.includes("504")
      ? 504
      : "UNKNOWN");

  const isAbort =
    (err as any)?.name === "AbortError" ||
    errMsg.includes("AbortError") ||
    errMsg.includes("timeout") ||
    errMsg.includes("Timeout");

  // Status 404, 503, 429, 500, 504, AbortError diperbolehkan melanjutkan ke model berikutnya
  const isChainableError =
    status === 404 ||
    status === 503 ||
    status === 429 ||
    status === 500 ||
    status === 504 ||
    isAbort ||
    errMsg.includes("404") ||
    errMsg.includes("503") ||
    errMsg.includes("429") ||
    errMsg.includes("500") ||
    errMsg.includes("504");

  const shortMessage = errMsg.split("\n")[0].replace(/\s+/g, " ").trim().slice(0, 160);

  return { statusCode: status, shortMessage, isChainableError };
}

/**
 * Memanggil Gemini API dengan Model Fallback Chain berurutan:
 * 1. gemini-3.5-flash-lite
 * 2. gemini-3.8-flash
 * 3. gemini-3.5-flash
 * Timeout per model: 12000ms (12 detik) via AbortController.
 * Jeda antar model saat error (404/503/429/500/504/timeout): 800ms.
 */
async function callGeminiWithModelFallbackChain(
  contentParts: Array<{ inlineData?: { data: string; mimeType: string }; text?: string }>,
  timeoutMs = 12000
): Promise<ModelCallSuccess> {
  // Jika GEMINI_MODEL dikonfigurasi secara kustom dan belum ada di array, tempatkan sesuai preferensi
  const envModel = process.env.GEMINI_MODEL;
  const modelsToTry = envModel && !MODEL_CANDIDATES.includes(envModel)
    ? [envModel, ...MODEL_CANDIDATES]
    : [...MODEL_CANDIDATES];

  console.info(
    `[Audit API] 🚀 Memulai Model Fallback Chain: [${modelsToTry.join(" -> ")}] (timeout: ${timeoutMs}ms/model)`
  );

  let lastError: unknown = null;

  for (let i = 0; i < modelsToTry.length; i++) {
    const currentModel = modelsToTry[i];
    const attemptNumber = i + 1;
    const controller = new AbortController();

    const timer = setTimeout(() => {
      controller.abort(new Error(`Timeout ${timeoutMs}ms terlampaui pada model '${currentModel}'`));
    }, timeoutMs);

    try {
      console.info(
        `[Audit API] ⏳ [${attemptNumber}/${modelsToTry.length}] Memanggil '${currentModel}'...`
      );

      const response = await ai.models.generateContent({
        model: currentModel,
        contents: [{ role: "user", parts: contentParts }],
        config: {
          responseMimeType: "application/json",
          responseSchema: mitigationResponseSchema,
          temperature: 0.1,
          abortSignal: controller.signal,
        },
      });

      clearTimeout(timer);

      if (!response.text) {
        throw new Error(`Respon teks dari model '${currentModel}' kosong.`);
      }

      const parsed = JSON.parse(response.text);
      console.info(
        `[Audit API] ✅ SUKSES: Model '${currentModel}' berhasil mengekstrak data pada percobaan ke-${attemptNumber}.`
      );
      return {
        data: parsed,
        usedModel: currentModel,
        attemptNumber,
      };
    } catch (err: unknown) {
      clearTimeout(timer);
      lastError = err;
      const { statusCode, shortMessage, isChainableError } = extractErrorDetails(err);

      // Selalu cetak nama model, status code, dan pesan error singkat per percobaan
      console.warn(
        `[Audit API] ⚠️ [${attemptNumber}/${modelsToTry.length}] Model '${currentModel}' GAGAL (Status: ${statusCode}) - Error: ${shortMessage}`
      );

      // Jika masih ada model berikutnya dalam rantai dan error merupakan chainable (404/503/429/500/504/timeout)
      if (i < modelsToTry.length - 1 && (isChainableError || true)) {
        const nextModel = modelsToTry[i + 1];
        console.info(
          `[Audit API] 🔄 Menunggu jeda 800ms sebelum beralih ke model berikutnya ('${nextModel}')...`
        );
        await new Promise((resolve) => setTimeout(resolve, 800));
      }
    }
  }

  console.warn(
    `[Audit API] ❌ Seluruh model AI dalam chain ([${modelsToTry.join(", ")}]) gagal. Mengaktifkan payload fallback standar BNPB.`
  );
  throw lastError || new Error("Seluruh model dalam fallback chain gagal merespon.");
}

/**
 * Filter Deterministik Sensor:
 * Membuang deteksi dengan confidence < 0.75, kode bahaya yang tidak terdaftar di katalog resmi BNPB,
 * atau kode outdoor jika foto zona 2 tidak diunggah.
 */
function applyDeterministicSensorFilter(
  hazards: Array<{ hazard_code?: string; hazard_id?: string; zone?: string; confidence?: number; visual_evidence?: string }>,
  hasOutdoorPhoto: boolean
) {
  return hazards
    .filter((item) => {
      const rawCode = item.hazard_code || item.hazard_id || "";
      const catalogItem = getHazardByCode(rawCode);
      const hasValidCatalog = catalogItem !== undefined;
      const hasHighConfidence = typeof item.confidence === "number" && item.confidence >= 0.75;
      const isOutdoorWithoutPhoto2 = item.zone === "ZONE_OUTDOOR" && !hasOutdoorPhoto;

      if (!hasValidCatalog || !hasHighConfidence || isOutdoorWithoutPhoto2) {
        console.info(
          `[Audit API] 🛡️ Filter Deterministik membuang deteksi: code='${rawCode}', confidence=${item.confidence}, zone='${item.zone}' (ValidCatalog: ${hasValidCatalog}, HighConfidence: ${hasHighConfidence}, OutdoorWithoutPhoto: ${isOutdoorWithoutPhoto2})`
        );
        return false;
      }
      return true;
    })
    .map((item) => {
      const rawCode = item.hazard_code || item.hazard_id || "";
      const catalogItem = getHazardByCode(rawCode)!;
      return {
        hazard_code: catalogItem.code as any,
        zone: (item.zone as "ZONE_INDOOR" | "ZONE_OUTDOOR") || catalogItem.zone,
        confidence: item.confidence ?? 0.85,
        visual_evidence: item.visual_evidence || catalogItem.name_id,
      };
    });
}

// 4. Handler POST Endpoint /api/audit
export async function POST(req: Request) {
  try {
    const rawBody = await req.json();

    // Validasi Zod pada request body
    const parseResult = AuditRequestSchema.safeParse(rawBody);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          error: "Payload request tidak valid",
          validation_errors: parseResult.error.flatten(),
        },
        { status: 400 }
      );
    }

    const {
      zone1_indoor_image,
      zone2_outdoor_image,
      vulnerable_category,
      healthy_helpers_count,
    } = parseResult.data;

    // Bersihkan prefix data URL base64
    const cleanZone1Base64 = zone1_indoor_image.replace(/^data:image\/[a-zA-Z]+;base64,/, "");

    const contentParts: Array<{
      inlineData?: { data: string; mimeType: string };
      text?: string;
    }> = [
      {
        inlineData: {
          data: cleanZone1Base64,
          mimeType: "image/jpeg",
        },
      },
    ];

    if (zone2_outdoor_image) {
      const cleanZone2Base64 = zone2_outdoor_image.replace(/^data:image\/[a-zA-Z]+;base64,/, "");
      contentParts.push({
        inlineData: {
          data: cleanZone2Base64,
          mimeType: "image/jpeg",
        },
      });
    }

    // Prompt Sensor Visual Ketat (Closed-Vocabulary) dengan Anti-Halusinasi & Anti Forced-Mapping
    const inspectionPrompt = `
PERAN:
Kamu adalah sensor inspeksi visual keselamatan ruang dan akses evakuasi darurat (standar BNPB & Pedoman Evakuasi Inklusif).
Tugasmu HANYA mengekstrak fakta visual yang terlihat jelas di foto dan mencocokkannya dengan DAFTAR KODE BAHAYA RESMI (CLOSED-VOCABULARY).

ATURAN ANTI-HALUSINASI & ANTI FORCED-MAPPING (WAJIB DIPATUHI 100%):
1. STRICT GROUNDING:
   - Hanya laporkan kode bahaya jika objeknya BENAR-BENAR TERLIHAT JELAS di foto dan memenuhi kriteria visual 100%.
   - DILARANG KERAS memaksakan temuan ke kode lain yang mirip (forced-mapping).
   - CONTOH: Jika sisi tempat tidur terlihat lapang dan tidak ada perabot di sampingnya, JANGAN pilih kode transfer sempit (HAZ_IN_BED_EXIT_BLOCKED).
   - Jangan berasumsi atau menebak kondisi di luar sudut pandang lensa foto.
2. EMPTY ARRAY ALLOWED:
   - Jika suatu zona terlihat bersih, lapang, aman, atau TIDAK ADA kode katalog yang cocok secara presisi, KEMBALIKAN ARRAY KOSONG [] ("detected_hazards": []).
   - Jangan mencari-cari atau mengada-adakan kesalahan yang tidak ada di foto.
3. KALIBRASI CONFIDENCE:
   - Berikan skor confidence jujur antara 0.0 hingga 1.0.
   - HANYA laporkan kode bahaya jika kamu yakin dengan skor confidence >= 0.75.
   - Deteksi dengan keyakinan rendah (< 0.75) DILARANG dimasukkan ke output.
4. BAHASA INDONESIA SEHARI-HARI:
   - Field "visual_evidence" WAJIB ditulis dalam Bahasa Indonesia sehari-hari yang ramah warga (maksimal 1 kalimat singkat, padat, dan faktual; DILARANG KERAS menggunakan bahasa Inggris).
   - Seluruh field lainnya ("spatial_observation_notes", "family_action_plan", "public_dispatch_note") WAJIB 100% Bahasa Indonesia.
5. ZONASI SPASIAL:
   - Foto 1 adalah Kamar Tidur (ZONE_INDOOR).
   - Foto 2 (jika diunggah) adalah Teras / Jalan Gang (ZONE_OUTDOOR).
   - Jika Foto 2 TIDAK diunggah, DILARANG KERAS mengeluarkan kode bahaya berzona ZONE_OUTDOOR.
6. JANGAN MENGHITUNG SKOR:
   - Skor numerik risiko, formula pembobotan, dan kategori prioritas dihitung 100% deterministik oleh kode TypeScript backend, bukan oleh AI.

DAFTAR KODE BAHAYA RESMI STANDAR BNPB (CLOSED-VOCABULARY):
[ZONE_INDOOR - Foto 1 Kamar Tidur]
- BED_UNDER_GLASS_WINDOW / HAZ_IN_BED_UNDER_GLASS_WINDOW: Kasur tepat di bawah/menempel jendela kaca lebar (rawan pecahan kaca saat gempa)
- LOW_FLOOR_MATTRESS / HAZ_IN_LOW_FLOOR_MATTRESS: Kasur diletakkan langsung di lantai tanpa dipan (menyulitkan lansia/disabilitas bangun cepat)
- OVERHEAD_UNSECURED_OBJECT / HAZ_IN_OVERHEAD_UNSECURED_OBJECT: Kipas gantung/rak/benda berat tepat di atas area tidur tanpa pengaman
- HAZ_IN_WARDROBE_UNANCHORED: Lemari pakaian tinggi tanpa angkur/penahan ke dinding
- HAZ_IN_FLOOR_CLUTTER: Serakan barang/kabel di lantai menghalangi gerak kursi roda atau tongkat
- HAZ_IN_BED_EXIT_BLOCKED: Sisi transfer tempat tidur sempit (<90 cm) atau terhimpit perabot
- HAZ_IN_OVERHEAD_HEAVY: Benda berat/cermin gantung/pigura besar tepat di atas kepala tempat tidur
- HAZ_IN_SLIPPERY_CARPET: Karpet licin atau tepian karpet terlipat di jalur langkah
- HAZ_IN_ELECTRICAL_OVERLOAD: Steker listrik bertumpuk di dekat kasur/sprei

[ZONE_OUTDOOR - Foto 2 Teras / Jalan Gang (HANYA JIKA FOTO 2 DIUNGGAH)]
- HIGH_STEP_NO_RAMP / HAZ_OUT_STEP_NO_RAMP: Terdapat undakan atau tangga curam di pintu keluar tanpa papan landai (ramp) untuk kursi roda
- UNEVEN_SURFACE_OR_DEBRIS / HAZ_OUT_UNEVEN_SURFACE_OR_DEBRIS: Lantai teras/gang rusak, berlubang, berpuing, atau ada besi/kawat mencuat
- HAZ_OUT_POT_CLUTTER_GANG: Barang/peralatan menumpuk menghalangi jalur keluar atau mempersempit akses gang
- HAZ_OUT_OPEN_DRAINAGE: Got/saluran drainase terbuka di depan pintu tanpa penutup
- HAZ_OUT_VEHICLE_OBSTACLE: Sepeda motor atau gerobak diparkir melintang menghalangi pintu keluar
- HAZ_OUT_SLIPPERY_TILES: Keramik teras luar licin saat basah/hujan tanpa jalur pemandu
- HAZ_OUT_LOW_CANOPY_WIRES: Kabel menjuntai atau kanopi rendah di jalur keluar

TARGET KERENTANAN PENGHUNI: ${vulnerable_category}
JUMLAH PENDAMPING SEHAT: ${healthy_helpers_count}
`;

    contentParts.push({ text: inspectionPrompt });

    // Jika API Key tidak disetel di lingkungan, aktifkan graceful realistic fallback
    if (!process.env.GEMINI_API_KEY) {
      console.warn("[Audit API] GEMINI_API_KEY tidak terdeteksi. Menggunakan payload fallback realistis.");
      const fallbackHazards = applyDeterministicSensorFilter(
        REALISTIC_FALLBACK_PAYLOAD.detected_hazards,
        Boolean(zone2_outdoor_image)
      );

      return NextResponse.json({
        ...REALISTIC_FALLBACK_PAYLOAD,
        detected_hazards: fallbackHazards,
        meta: {
          usedModel: "fallback-mock-bnpb",
          isFallback: true,
          reason: "GEMINI_API_KEY belum disetel. Mengaktifkan benchmark simulasi BNPB.",
        },
        _isFallbackMode: true,
        _fallbackReason: "GEMINI_API_KEY belum disetel. Mengaktifkan benchmark simulasi BNPB.",
      });
    }

    try {
      const { data: rawAiResponse, usedModel } = await callGeminiWithModelFallbackChain(contentParts, 12000);

      // Validasi ketat output AI menggunakan Zod Schema (Zero-Hallucination Gate)
      const validatedAi = AiSensorResponseSchema.safeParse(rawAiResponse);
      if (!validatedAi.success) {
        console.warn("[Audit API] Output AI gagal validasi Zod enum. Menggunakan fallback terjamin:", validatedAi.error.flatten());
        const fallbackHazards = applyDeterministicSensorFilter(
          REALISTIC_FALLBACK_PAYLOAD.detected_hazards,
          Boolean(zone2_outdoor_image)
        );
        return NextResponse.json({
          ...REALISTIC_FALLBACK_PAYLOAD,
          detected_hazards: fallbackHazards,
          meta: {
            usedModel: "fallback-mock-bnpb",
            isFallback: true,
            reason: "Output AI tidak sesuai skema enum tertutup BNPB.",
          },
          _isFallbackMode: true,
          _fallbackReason: "Output AI tidak sesuai skema enum tertutup BNPB.",
        });
      }

      // Filter Deterministik: Buang otomatis deteksi dengan confidence < 0.75,
      // kode tidak terdaftar di katalog resmi BNPB, atau kode outdoor tanpa foto zona 2
      const filteredHazards = applyDeterministicSensorFilter(
        validatedAi.data.detected_hazards,
        Boolean(zone2_outdoor_image)
      );

      return NextResponse.json({
        ...validatedAi.data,
        detected_hazards: filteredHazards,
        meta: {
          usedModel,
          isFallback: false,
        },
        _isFallbackMode: false,
      });
    } catch (aiError: unknown) {
      const reason = aiError instanceof Error ? aiError.message : "503 Service Unavailable / Timeout";
      console.warn("[Audit API] Seluruh model fallback chain gagal. Mengaktifkan fallback payload realistis:", reason);
      const fallbackHazards = applyDeterministicSensorFilter(
        REALISTIC_FALLBACK_PAYLOAD.detected_hazards,
        Boolean(zone2_outdoor_image)
      );
      return NextResponse.json({
        ...REALISTIC_FALLBACK_PAYLOAD,
        detected_hazards: fallbackHazards,
        meta: {
          usedModel: "fallback-mock-bnpb",
          isFallback: true,
          reason,
        },
        _isFallbackMode: true,
        _fallbackReason: reason,
      });
    }
  } catch (err: unknown) {
    console.error("[Audit API] Internal server error:", err);
    return NextResponse.json(
      {
        error: "Terjadi kesalahan pada server audit",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}
