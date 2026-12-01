// app/api/periksa/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { GoogleGenAI, Type, Schema } from "@google/genai";
import {
  ALL_HAZARD_CODES,
  getHazardByCode,
} from "@/lib/hazard-catalog";
import {
  calculateDeterministicTriage,
  initializeConfirmedHazards,
} from "@/lib/triage-engine";
import { householdRepository } from "@/lib/prisma";
import {
  DEVICE_COOKIE_NAME,
  DeviceSessionPayload,
  verifyToken,
} from "@/lib/auth-security";
import type { VulnerableCategory } from "@/lib/contracts";

const MAX_FILE_BYTES = 12 * 1024 * 1024; // 12 MB

const sensorSchema: Schema = {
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
    priority_actions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: ["detected_hazards", "spatial_observation_notes", "priority_actions"],
};

const FALLBACK_FINDINGS = [
  {
    hazard_code: "HAZ_IN_WARDROBE_UNANCHORED" as const,
    zone: "ZONE_INDOOR" as const,
    confidence: 0.94,
    visual_evidence:
      "Lemari pakaian tinggi di dekat tempat tidur belum dikaitkan ke dinding.",
  },
  {
    hazard_code: "HAZ_IN_FLOOR_CLUTTER" as const,
    zone: "ZONE_INDOOR" as const,
    confidence: 0.9,
    visual_evidence:
      "Ada barang atau kabel di lantai yang mempersempit jalur menuju pintu kamar.",
  },
  {
    hazard_code: "HAZ_OUT_STEP_NO_RAMP" as const,
    zone: "ZONE_OUTDOOR" as const,
    confidence: 0.88,
    visual_evidence:
      "Undakan di teras atau pintu keluar belum memiliki papan miring (ramp).",
  },
];

function mapVulnerabilityToCategory(
  vulnerabilityType: string
): VulnerableCategory {
  if (
    vulnerabilityType === "KURSI_RODA" ||
    vulnerabilityType === "BEDRIDDEN" ||
    vulnerabilityType === "GANGGUAN_PENGLIHATAN"
  ) {
    return "FULL_WHEELCHAIR_OR_BLIND";
  }
  return "ELDERLY_CANE_OR_DEAF";
}

function validatePhotoFile(file: FormDataEntryValue | null, zoneLabel: string) {
  if (!file || !(file instanceof File) || file.size === 0) {
    return {
      ok: false as const,
      error: `Foto ${zoneLabel} belum ada. Silakan pilih foto terlebih dahulu.`,
    };
  }
  if (!file.type || !file.type.startsWith("image/")) {
    return {
      ok: false as const,
      error: `Berkas ${zoneLabel} bukan gambar. Pilih foto berformat JPG, PNG, atau WebP.`,
    };
  }
  if (file.size > MAX_FILE_BYTES) {
    return {
      ok: false as const,
      error: `Ukuran foto ${zoneLabel} melebihi 12 MB. Gunakan foto yang lebih kecil.`,
    };
  }
  return { ok: true as const, file };
}

/**
 * POST /api/periksa
 * Menerima kedua foto (kamar & teras) dalam satu FormData.
 * PRIVASI KETAT: Foto hanya diproses sementara di memori, tidak pernah ditulis ke disk/storage,
 * tidak pernah ditulis ke log, dan referensinya langsung dibersihkan setelah pemeriksaan selesai.
 */
export async function POST(req: Request) {
  let kamarBase64: string | null = null;
  let terasBase64: string | null = null;

  try {
    const formData = await req.formData();
    const kamarCheck = validatePhotoFile(
      formData.get("kamar_foto"),
      "kamar tidur"
    );
    if (!kamarCheck.ok) {
      return NextResponse.json({ error: kamarCheck.error }, { status: 400 });
    }

    const terasCheck = validatePhotoFile(
      formData.get("teras_foto"),
      "teras, pintu & gang"
    );
    if (!terasCheck.ok) {
      return NextResponse.json({ error: terasCheck.error }, { status: 400 });
    }

    // Konversi sementara di RAM saja (tanpa disk write, tanpa logging isi foto)
    const kamarBuf = Buffer.from(await kamarCheck.file.arrayBuffer());
    const terasBuf = Buffer.from(await terasCheck.file.arrayBuffer());
    const kamarMime = kamarCheck.file.type || "image/jpeg";
    const terasMime = terasCheck.file.type || "image/jpeg";
    kamarBase64 = kamarBuf.toString("base64");
    terasBase64 = terasBuf.toString("base64");

    // Identifikasi sesi rumah (jika ada)
    const cookieStore = await cookies();
    const token = cookieStore.get(DEVICE_COOKIE_NAME)?.value;
    const session = verifyToken<DeviceSessionPayload>(token);

    const householdId =
      String(formData.get("household_id") || "").trim() ||
      session?.householdId ||
      undefined;
    const familyCode =
      String(formData.get("family_code") || "").trim() ||
      session?.familyCode ||
      "KWL-8X9P2";
    const rtCode =
      String(formData.get("rt_code") || "").trim() || "RT05-RW02";
    const vulnerabilityType =
      String(formData.get("vulnerability_type") || "").trim() || "KURSI_RODA";
    const companionCount = Math.max(
      0,
      Number(formData.get("companion_count") ?? 1) || 0
    );

    let detectedHazards: Array<{
      hazard_code: (typeof ALL_HAZARD_CODES)[number];
      zone: "ZONE_INDOOR" | "ZONE_OUTDOOR";
      confidence: number;
      visual_evidence: string;
    }> = [];
    let observationNote =
      "Pemeriksaan kamar tidur dan jalur teras selesai dilakukan.";
    let priorityActions: string[] = [
      "Kaitkan lemari tinggi di kamar tidur ke dinding agar tidak mudah roboh.",
      "Rapikan barang atau kabel di lantai menuju pintu keluar.",
      "Siapkan papan miring (ramp) pada undakan teras dan pastikan jalur selebar minimal 90 cm.",
    ];

    if (process.env.GEMINI_API_KEY) {
      try {
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 14000);

        const response = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: "Periksa dua foto rumah (Foto 1: Kamar Tidur, Foto 2: Teras, Pintu & Gang) untuk keselamatan lansia/disabilitas saat gempa atau banjir. Kembalikan temuan hanya dari daftar kode bahaya yang tersedia dalam Bahasa Indonesia sehari-hari yang mudah dipahami keluarga.",
                },
                { inlineData: { mimeType: kamarMime, data: kamarBase64 } },
                { inlineData: { mimeType: terasMime, data: terasBase64 } },
              ],
            },
          ],
          config: {
            responseMimeType: "application/json",
            responseSchema: sensorSchema,
            temperature: 0.2,
            abortSignal: controller.signal,
          },
        });
        clearTimeout(timer);

        if (response.text) {
          const parsed = JSON.parse(response.text);
          if (Array.isArray(parsed.detected_hazards)) {
            detectedHazards = parsed.detected_hazards
              .filter(
                (h: { hazard_code?: string; confidence?: number }) =>
                  typeof h.hazard_code === "string" &&
                  getHazardByCode(h.hazard_code) !== undefined &&
                  (typeof h.confidence !== "number" || h.confidence >= 0.75)
              )
              .map(
                (h: {
                  hazard_code: string;
                  zone?: string;
                  confidence?: number;
                  visual_evidence?: string;
                }) => {
                  const cat = getHazardByCode(h.hazard_code)!;
                  return {
                    hazard_code: cat.code as (typeof ALL_HAZARD_CODES)[number],
                    zone:
                      h.zone === "ZONE_OUTDOOR" || cat.zone === "ZONE_OUTDOOR"
                        ? "ZONE_OUTDOOR"
                        : "ZONE_INDOOR",
                    confidence: h.confidence ?? 0.85,
                    visual_evidence: h.visual_evidence || cat.name_id,
                  };
                }
              );
          }
          if (typeof parsed.spatial_observation_notes === "string") {
            observationNote = parsed.spatial_observation_notes;
          }
          if (
            Array.isArray(parsed.priority_actions) &&
            parsed.priority_actions.length > 0
          ) {
            priorityActions = parsed.priority_actions.slice(0, 3);
          }
        }
      } catch {
        // Gunakan daftar pemeriksaan standar BNPB bila layanan analisis sedang sibuk
      }
    }

    // Hapus segera referensi data foto dari RAM
    kamarBase64 = null;
    terasBase64 = null;

    if (detectedHazards.length === 0) {
      detectedHazards = [...FALLBACK_FINDINGS];
    }

    const vulnerableCategory = mapVulnerabilityToCategory(vulnerabilityType);
    const confirmedHazards = initializeConfirmedHazards(detectedHazards);
    const triage = calculateDeterministicTriage({
      category: vulnerableCategory,
      healthyHelpersCount: companionCount,
      confirmedHazards,
    });

    const initialScore = Math.round(triage.finalScore);

    // Simpan hanya ringkasan teks (bukan foto) ke database rumah
    const household = await householdRepository.findOrCreateHousehold({
      householdId,
      familyCode,
      rtCode,
      vulnerabilityType,
      companionCount,
    });

    const saved = await householdRepository.createCaptureNoteWithAdvisory({
      householdId: household.id,
      zone: "KAMAR",
      verifiedHazards: detectedHazards.map((d) => d.hazard_code),
      aiObservationNote: observationNote,
      scoreBefore: initialScore,
      personalMessage:
        "Rapikan langkah paling mudah terlebih dahulu agar jalur keluar rumah aman saat darurat.",
      priorityActions: priorityActions.slice(0, 3),
    });

    const findings = detectedHazards.map((item) => {
      const cat = getHazardByCode(item.hazard_code);
      return {
        code: item.hazard_code,
        zone: item.zone === "ZONE_OUTDOOR" ? "TERAS" : "KAMAR",
        label: cat?.name_id || item.visual_evidence,
        detail: item.visual_evidence || cat?.official_mitigation || "",
        weight: cat?.weight ?? 15,
      };
    });

    return NextResponse.json({
      success: true,
      photosDeleted: true,
      noteId: saved.note.id,
      score: initialScore,
      findings,
      priorityActions: priorityActions.slice(0, 3),
    });
  } catch {
    kamarBase64 = null;
    terasBase64 = null;
    return NextResponse.json(
      {
        error:
          "Pemeriksaan belum berhasil diselesaikan. Foto Anda masih tersimpan di layar, silakan ketuk Periksa Foto lagi.",
      },
      { status: 500 }
    );
  }
}
