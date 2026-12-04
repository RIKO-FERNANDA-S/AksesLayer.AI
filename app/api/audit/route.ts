// app/api/audit/route.ts
import { NextResponse } from "next/server";
import { GoogleGenAI, Type, Schema } from "@google/genai";
import { ALL_HAZARD_CODES, HAZARD_CATALOG, getHazardByCode } from "@/lib/hazard-catalog";
import {
  AuditRequestSchema,
  AiSensorResponseSchema,
  AiSensorResponse,
  VulnerableCategory,
} from "@/lib/contracts";
import {
  calculateDeterministicTriage,
  initializeConfirmedHazards,
} from "@/lib/triage-engine";
import {
  householdRepository,
  CaptureNoteModel,
} from "@/lib/prisma";
import { resolveHouseholdCoordinates } from "@/lib/geocoding";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// 1. Strict Closed-Vocabulary Schema untuk Sensor AI Gemini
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
    personal_advisory: {
      type: Type.OBJECT,
      properties: {
        personal_message: { type: Type.STRING },
        priority_actions: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: ["personal_message", "priority_actions"],
    },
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
    "spatial_observation_notes",
    "personal_advisory",
    "family_action_plan",
    "community_triage_metadata",
  ],
};

// 2. Realistic Fallback Payload (Standar BNPB, Bahasa Warga-able)
const REALISTIC_FALLBACK_PAYLOAD: AiSensorResponse & {
  _isFallbackMode: boolean;
  _fallbackReason: string;
} = {
  detected_hazards: [
    {
      hazard_code: "HAZ_IN_WARDROBE_UNANCHORED",
      zone: "ZONE_INDOOR",
      confidence: 0.95,
      visual_evidence:
        "Lemari pakaian kayu tinggi di samping tempat tidur tampak belum dipasangi siku pengaman ke dinding.",
    },
    {
      hazard_code: "HAZ_IN_FLOOR_CLUTTER",
      zone: "ZONE_INDOOR",
      confidence: 0.92,
      visual_evidence:
        "Terdapat barang dan kabel di lantai samping kasur yang mempersempit jalur gerak kursi roda kurang dari 90 cm.",
    },
    {
      hazard_code: "HAZ_OUT_STEP_NO_RAMP",
      zone: "ZONE_OUTDOOR",
      confidence: 0.88,
      visual_evidence:
        "Undakan tangga teras depan setinggi 20 cm belum dilengkapi papan miring (ramp) untuk kursi roda.",
    },
  ],
  spatial_observation_notes:
    "Kamar tidur memiliki lemari tinggi yang belum dikaitkan ke dinding dan jalur pintu teras memiliki undakan tanpa papan miring untuk kursi roda.",
  family_action_plan: {
    estimated_evacuation_minutes: 5,
    role_assignments: [
      {
        member_role: "Pendamping Utama di Rumah",
        specific_task:
          "Melindungi kepala orang tua saat guncangan awal, membantu pindah ke kursi roda, dan mendorong menuju pintu teras.",
      },
      {
        member_role: "Anggota Keluarga / Tetangga Terdekat",
        specific_task:
          "Membuka lebar pintu keluar, memasang papan miring di undakan teras, mematikan kompor/listrik, dan membawa Tas Siaga.",
      },
    ],
    emergency_bag_essentials: [
      "Obat rutin harian minimal untuk 7 hari beserta catatan dosis",
      "KTP, KK, dan kartu BPJS dalam map plastik kedap air",
      "Peluit darurat dan senter kepala dengan baterai cadangan",
      "Sarung tangan kain tebal dan kain gendongan darurat",
    ],
  },
  community_triage_metadata: {
    public_dispatch_note:
      "Butuh 2 relawan & papan ramp portabel untuk membantu evakuasi kursi roda melewati undakan teras 20 cm.",
  },
  _isFallbackMode: true,
  _fallbackReason: "Koneksi sedang padat. Menampilkan panduan standar BNPB.",
};

export const MODEL_CANDIDATES = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3-flash-preview",
];

interface ModelCallSuccess {
  data: any;
  usedModel: string;
  attemptNumber: number;
}

function extractErrorDetails(err: unknown): {
  statusCode: string | number;
  shortMessage: string;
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

  const shortMessage = errMsg.split("\n")[0].replace(/\s+/g, " ").trim().slice(0, 160);
  return { statusCode: status, shortMessage };
}

/**
 * Memanggil Gemini API dengan Fail-Safe 8s Timeout per percobaan sesuai spesifikasi
 */
async function callGeminiWithModelFallbackChain(
  contentParts: Array<{ inlineData?: { data: string; mimeType: string }; text?: string }>,
  timeoutMs = 8000
): Promise<ModelCallSuccess> {
  const envModel = process.env.GEMINI_MODEL;
  const modelsToTry =
    envModel && !MODEL_CANDIDATES.includes(envModel)
      ? [envModel, ...MODEL_CANDIDATES]
      : [...MODEL_CANDIDATES];

  let lastError: unknown = null;

  for (let i = 0; i < modelsToTry.length; i++) {
    const currentModel = modelsToTry[i];
    const attemptNumber = i + 1;
    const controller = new AbortController();

    const timer = setTimeout(() => {
      controller.abort(
        new Error(`Timeout ${timeoutMs}ms terlampaui pada model '${currentModel}'`)
      );
    }, timeoutMs);

    try {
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
      return {
        data: parsed,
        usedModel: currentModel,
        attemptNumber,
      };
    } catch (err: unknown) {
      clearTimeout(timer);
      lastError = err;
      const { statusCode, shortMessage } = extractErrorDetails(err);
      console.warn(
        `[Audit API] ⚠️ [${attemptNumber}/${modelsToTry.length}] Model '${currentModel}' GAGAL (Status: ${statusCode}) - Error: ${shortMessage}`
      );

      if (i < modelsToTry.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 400));
      }
    }
  }

  throw lastError || new Error("Seluruh model dalam fallback chain gagal merespon.");
}

function applyDeterministicSensorFilter(
  hazards: Array<{
    hazard_code?: string;
    hazard_id?: string;
    zone?: string;
    confidence?: number;
    visual_evidence?: string;
  }>,
  hasOutdoorPhoto: boolean
) {
  return hazards
    .filter((item) => {
      const rawCode = item.hazard_code || item.hazard_id || "";
      const catalogItem = getHazardByCode(rawCode);
      const hasValidCatalog = catalogItem !== undefined;
      const hasHighConfidence =
        typeof item.confidence === "number" && item.confidence >= 0.75;
      const isOutdoorWithoutPhoto2 =
        item.zone === "ZONE_OUTDOOR" && !hasOutdoorPhoto;

      return hasValidCatalog && hasHighConfidence && !isOutdoorWithoutPhoto2;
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

function mapCategoryToVulnerabilityType(cat: VulnerableCategory): string {
  switch (cat) {
    case "FULL_WHEELCHAIR_OR_BLIND":
      return "KURSI_RODA";
    case "ELDERLY_CANE_OR_DEAF":
      return "LANSIA_MANDIRI";
    default:
      return "GANGGUAN_PENGLIHATAN";
  }
}

/**
 * Membangun Saran Pribadi Deterministik (Fail-Safe Template) jika Gemini timeout/offline,
 * tetap memperhitungkan riwayat CaptureNote sebelumnya dan catatan keluarga.
 */
function buildDeterministicPersonalAdvisory(params: {
  vulnerableCategory: VulnerableCategory;
  companionCount: number;
  verifiedHazardCodes: string[];
  recentNotes: CaptureNoteModel[];
  userNote?: string | null;
}): { personalMessage: string; priorityActions: string[] } {
  const resolvedPastCount = params.recentNotes.filter((n) => n.isResolved).length;
  const profileLabel =
    params.vulnerableCategory === "FULL_WHEELCHAIR_OR_BLIND"
      ? "pengguna kursi roda / tunanetra"
      : params.vulnerableCategory === "ELDERLY_CANE_OR_DEAF"
      ? "orang tua dengan tongkat jalan"
      : "anggota keluarga rentan";

  const progressGreeting =
    resolvedPastCount > 0
      ? `Terima kasih sudah merapikan ${resolvedPastCount} titik rintangan pada pengecekan sebelumnya! Rumah Bapak/Ibu kini jauh lebih siap. `
      : "Langkah awal yang sangat baik untuk memeriksa kesiapan jalur keluar di rumah Bapak/Ibu. ";

  const companionAdvice =
    params.companionCount === 0
      ? "Karena sering tidak ada pendamping di rumah pada jam kerja, pastikan jalur dari kasur ke pintu luar benar-benar lapang dan peluit darurat selalu mudah diraih."
      : `Dengan adanya ${params.companionCount} pendamping di rumah, pembagian tugas saat gempa bisa dilakukan lebih cepat.`;

  const customNoteAck = params.userNote
    ? ` Sesuai catatan keluarga ("${params.userNote}"), pastikan posisi alat bantu tersebut tidak terhalang barang lain.`
    : "";

  const actions: string[] = [];
  for (const code of params.verifiedHazardCodes) {
    const catalog = HAZARD_CATALOG[code as keyof typeof HAZARD_CATALOG];
    if (catalog && actions.length < 3) {
      actions.push(catalog.official_mitigation);
    }
  }

  while (actions.length < 3) {
    if (actions.length === 0) {
      actions.push(
        `Pertahankan lebar jalur minimal 90 cm dari samping tempat tidur ${profileLabel} hingga pintu teras depan.`
      );
    } else if (actions.length === 1) {
      actions.push(
        "Simpan Tas Siaga berisi obat rutin 7 hari, senter, dan peluit tepat di dekat pintu keluar utama."
      );
    } else {
      actions.push(
        "Sepakati siapa yang bertugas memapah/mendorong kursi roda dan siapa yang membuka pintu saat guncangan terjadi."
      );
    }
  }

  return {
    personalMessage: `${progressGreeting}Untuk keselamatan ${profileLabel} di rumah ini, ${companionAdvice}${customNoteAck}`,
    priorityActions: actions.slice(0, 3),
  };
}

export async function POST(req: Request) {
  try {
    const rawBody = await req.json();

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
      neighborhood_id,
      household_id,
      family_code,
      user_note,
      street_address,
      latitude,
      longitude,
    } = parseResult.data;

    // Geocode alamat jalan warga jika dikirim
    let resolvedLat: number | undefined = undefined;
    let resolvedLng: number | undefined = undefined;
    if (street_address || (typeof latitude === "number" && typeof longitude === "number")) {
      const geo = await resolveHouseholdCoordinates({
        streetAddress: street_address || "Jl. Ketintang Baru",
        seedKey: family_code || household_id || "KWL-DEFAULT",
        explicitLat: latitude,
        explicitLng: longitude,
      });
      resolvedLat = geo.latitude;
      resolvedLng = geo.longitude;
    }

    // 1. Temukan atau buat Household (Zero-Friction Identity: Kode Rumah KWL-XXX)
    const vulnerabilityType = mapCategoryToVulnerabilityType(vulnerable_category);
    const household = await householdRepository.findOrCreateHousehold({
      familyCode: family_code || undefined,
      householdId: household_id || undefined,
      rtCode: neighborhood_id || "RT05-RW02",
      ...(street_address ? { streetAddress: street_address.trim() } : {}),
      ...(resolvedLat !== undefined ? { latitude: resolvedLat } : {}),
      ...(resolvedLng !== undefined ? { longitude: resolvedLng } : {}),
      vulnerabilityType,
      companionCount: healthy_helpers_count,
    });

    // 2. Ambil maksimal 3 CaptureNote terakhir untuk Longitudinal Context Injection
    const recentNotes = await householdRepository.getRecentNotes(household.id, 3);
    const historyContextText =
      recentNotes.length === 0
        ? "Ini adalah pengecekan foto pertama untuk rumah ini."
        : recentNotes
            .map(
              (n, idx) =>
                `Riwayat #${idx + 1} (${n.zone}, Status: ${
                  n.isResolved ? "SUDAH DIRAPIKAN" : "BELUM DIRAPIKAN"
                }, Skor Awal: ${n.scoreBefore}${
                  n.scoreAfter ? ` -> Skor Sesudah: ${n.scoreAfter}` : ""
                }): Temuan=[${n.verifiedHazards.join(", ")}]. Ringkasan="${
                  n.aiObservationNote
                }". Catatan Keluarga="${n.userNote || "-"}"`
            )
            .join("\n");

    // 3. Proses foto HANYA di memori (Zero Raw-Photo Retention: foto TIDAK PERNAH disimpan ke DB/disk)
    const cleanZone1Base64 = zone1_indoor_image.replace(
      /^data:image\/[a-zA-Z]+;base64,/,
      ""
    );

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
      const cleanZone2Base64 = zone2_outdoor_image.replace(
        /^data:image\/[a-zA-Z]+;base64,/,
        ""
      );
      contentParts.push({
        inlineData: {
          data: cleanZone2Base64,
          mimeType: "image/jpeg",
        },
      });
    }

    const inspectionPrompt = `
PERAN:
Kamu adalah Penasihat Keselamatan Rumah Keluarga & Sensor Inspeksi Visual (standar BNPB & PUPR).
Tugasmu:
1. Mengekstrak fakta rintangan fisik yang terlihat jelas di foto ke DAFTAR KODE BAHAYA RESMI (CLOSED-VOCABULARY).
2. Memberikan "spatial_observation_notes" (1-2 kalimat ringkasan faktual kondisi ruangan dengan bahasa warga yang sopan dan jelas).
3. Menyusun "personal_advisory" ("personal_message" + 3 "priority_actions") yang hangat, menghargai progres perbaikan keluarga sebelumnya, dan menyesuaikan dengan kondisi penghuni rumah.

KONTEKS RUMAH TANGGA INI (KODE RUMAH: ${household.familyCode}):
- Kondisi Penghuni Rentan: ${vulnerabilityType} (${vulnerable_category})
- Jumlah Pendamping Sehat di Rumah: ${healthy_helpers_count} orang
- Catatan Tambahan Keluarga Saat Ini: "${user_note || "Tidak ada catatan khusus"}"
- RIWAYAT 3 PENGECEKAN FOTO SEBELUMNYA:
${historyContextText}

ATURAN BAHASA WARGA (ANTI-JARGON TEKNIS - WAJIB DIPATUHI 100%):
- Gunakan Bahasa Indonesia sehari-hari yang hangat, hormat kepada orang tua/lansia, dan langsung bisa dipraktikkan.
- DILARANG KERAS menggunakan kata teknis seperti: "confidence", "enum", "AI model", "parameter", "dataset", "threshold", atau bahasa Inggris.
- Jika pada riwayat sebelumnya ada rintangan yang berstatus SUDAH DIRAPIKAN, berikan apresiasi singkat di awal "personal_message".
- Hanya laporkan kode bahaya jika objeknya benar-benar terlihat jelas di foto dengan keyakinan >= 0.75. Jika ruangan bersih, kembalikan array kosong [].

DAFTAR KODE BAHAYA RESMI STANDAR BNPB:
[ZONE_INDOOR - Kamar Tidur]
- BED_UNDER_GLASS_WINDOW / HAZ_IN_BED_UNDER_GLASS_WINDOW: Kasur tepat di bawah jendela kaca lebar
- LOW_FLOOR_MATTRESS / HAZ_IN_LOW_FLOOR_MATTRESS: Kasur langsung di lantai tanpa dipan
- OVERHEAD_UNSECURED_OBJECT / HAZ_IN_OVERHEAD_UNSECURED_OBJECT: Kipas/rak/benda berat di atas kasur
- HAZ_IN_WARDROBE_UNANCHORED: Lemari pakaian tinggi belum dipaku/diangkur ke dinding
- HAZ_IN_FLOOR_CLUTTER: Barang/kabel berserakan di lantai menghalangi kursi roda/tongkat
- HAZ_IN_BED_EXIT_BLOCKED: Samping tempat tidur sempit (<90 cm) terhimpit perabot
- HAZ_IN_OVERHEAD_HEAVY: Cermin/pigura berat di atas kepala kasur
- HAZ_IN_SLIPPERY_CARPET: Karpet licin atau tepian terlipat
- HAZ_IN_ELECTRICAL_OVERLOAD: Colokan listrik menumpuk dekat kasur

[ZONE_OUTDOOR - Teras / Akses Gang (Hanya jika foto ke-2 ada)]
- HIGH_STEP_NO_RAMP / HAZ_OUT_STEP_NO_RAMP: Undakan/tangga pintu keluar tanpa papan miring (ramp)
- UNEVEN_SURFACE_OR_DEBRIS / HAZ_OUT_UNEVEN_SURFACE_OR_DEBRIS: Lantai teras/gang berlubang atau berpuing
- HAZ_OUT_POT_CLUTTER_GANG: Barang/pot menumpuk mempersempit jalan keluar
- HAZ_OUT_OPEN_DRAINAGE: Saluran got terbuka tanpa penutup di depan pintu
- HAZ_OUT_VEHICLE_OBSTACLE: Motor/gerobak parkir menghalangi pintu keluar
- HAZ_OUT_SLIPPERY_TILES: Keramik teras licin tanpa alas anti-slip
- HAZ_OUT_LOW_CANOPY_WIRES: Kabel/kanopi rendah di jalur keluar
`;

    contentParts.push({ text: inspectionPrompt });

    let finalHazards = applyDeterministicSensorFilter(
      REALISTIC_FALLBACK_PAYLOAD.detected_hazards,
      Boolean(zone2_outdoor_image)
    );
    let observationNote = REALISTIC_FALLBACK_PAYLOAD.spatial_observation_notes;
    let familyActionPlan = REALISTIC_FALLBACK_PAYLOAD.family_action_plan;
    let communityMetadata = REALISTIC_FALLBACK_PAYLOAD.community_triage_metadata;
    let personalAdvisoryData = buildDeterministicPersonalAdvisory({
      vulnerableCategory: vulnerable_category,
      companionCount: healthy_helpers_count,
      verifiedHazardCodes: finalHazards.map((h) => h.hazard_code),
      recentNotes,
      userNote: user_note,
    });
    let usedModel = "fallback-standar-bnpb";
    let isFallback = true;
    let fallbackReason =
      "Koneksi sedang padat. Menampilkan panduan standar BNPB.";

    if (process.env.GEMINI_API_KEY) {
      try {
        // Fail-Safe 8 detik timeout via AbortController
        const { data: rawAiResponse, usedModel: modelName } =
          await callGeminiWithModelFallbackChain(contentParts, 8000);

        const validatedAi = AiSensorResponseSchema.safeParse(rawAiResponse);
        if (validatedAi.success) {
          finalHazards = applyDeterministicSensorFilter(
            validatedAi.data.detected_hazards,
            Boolean(zone2_outdoor_image)
          );
          observationNote =
            validatedAi.data.spatial_observation_notes ||
            (finalHazards.length === 0
              ? "Area ruangan terlihat lapang dan tidak ditemukan rintangan besar pada jalur keluar."
              : REALISTIC_FALLBACK_PAYLOAD.spatial_observation_notes);
          familyActionPlan = validatedAi.data.family_action_plan;
          communityMetadata = validatedAi.data.community_triage_metadata;

          const rawPersonal = (rawAiResponse as any)?.personal_advisory;
          if (
            rawPersonal &&
            typeof rawPersonal.personal_message === "string" &&
            Array.isArray(rawPersonal.priority_actions) &&
            rawPersonal.priority_actions.length > 0
          ) {
            personalAdvisoryData = {
              personalMessage: rawPersonal.personal_message,
              priorityActions: rawPersonal.priority_actions.slice(0, 3),
            };
          } else {
            personalAdvisoryData = buildDeterministicPersonalAdvisory({
              vulnerableCategory: vulnerable_category,
              companionCount: healthy_helpers_count,
              verifiedHazardCodes: finalHazards.map((h) => h.hazard_code),
              recentNotes,
              userNote: user_note,
            });
          }

          usedModel = modelName;
          isFallback = false;
          fallbackReason = "";
        }
      } catch (aiErr: unknown) {
        fallbackReason =
          aiErr instanceof Error
            ? aiErr.message
            : "Koneksi sedang padat. Menampilkan panduan standar BNPB.";
        personalAdvisoryData = buildDeterministicPersonalAdvisory({
          vulnerableCategory: vulnerable_category,
          companionCount: healthy_helpers_count,
          verifiedHazardCodes: finalHazards.map((h) => h.hazard_code),
          recentNotes,
          userNote: user_note,
        });
      }
    }

    // 4. Hitung Skor Deterministik Awal (S = 0.45V + 0.35H + 0.20C)
    const confirmedInit = initializeConfirmedHazards(finalHazards);
    const initialTriage = calculateDeterministicTriage({
      category: vulnerable_category,
      confirmedHazards: confirmedInit,
      healthyHelpersCount: healthy_helpers_count,
      disabilityProfile: household.vulnerabilityType || vulnerabilityType,
    });

    // Pastikan catatan dispatch komunitas memakai instruksi taktis non-sensitif dari engine
    communityMetadata = {
      ...communityMetadata,
      public_dispatch_note: initialTriage.public_dispatch_note,
    };

    // 5. Simpan CaptureNote & PersonalAdvisory (Tanpa Menyimpan Foto Mentah!)
    const captureZone: "KAMAR" | "GANG" = zone2_outdoor_image ? "GANG" : "KAMAR";
    const { note: savedNote, advisory: savedAdvisory } =
      await householdRepository.createCaptureNoteWithAdvisory({
        householdId: household.id,
        zone: captureZone,
        verifiedHazards: finalHazards.map((h) => h.hazard_code),
        aiObservationNote: observationNote,
        userNote: user_note || null,
        scoreBefore: Math.round(initialTriage.scores.finalScore),
        personalMessage: personalAdvisoryData.personalMessage,
        priorityActions: personalAdvisoryData.priorityActions,
        publicLogisticsLabel: initialTriage.public_dispatch_note,
      });

    const updatedHousehold = await householdRepository.findOrCreateHousehold({
      householdId: household.id,
      latestScore: Math.round(initialTriage.scores.finalScore),
    });

    return NextResponse.json({
      detected_hazards: finalHazards,
      spatial_observation_notes: observationNote,
      adaptive_sop: initialTriage.adaptive_sop,
      family_action_plan: familyActionPlan,
      community_triage_metadata: communityMetadata,
      household: updatedHousehold,
      capture_note: savedNote,
      personal_advisory: savedAdvisory,
      meta: {
        usedModel,
        isFallback,
        reason: fallbackReason || undefined,
      },
      _isFallbackMode: isFallback,
      _fallbackReason: fallbackReason || undefined,
    });
  } catch (err: unknown) {
    console.error("[Audit API] Internal server error:", err);
    return NextResponse.json(
      {
        error: "Terjadi kesalahan pada server pengecekan rumah",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}
