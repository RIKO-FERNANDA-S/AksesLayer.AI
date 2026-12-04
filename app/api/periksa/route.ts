// app/api/periksa/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { GoogleGenAI, Type, Schema } from "@google/genai";
import {
  ALL_HAZARD_CODES,
  getAdaptiveSopForHazard,
  getHazardByCode,
} from "@/lib/hazard-catalog";
import {
  calculateDeterministicTriage,
  initializeConfirmedHazards,
} from "@/lib/triage-engine";
import {
  mapProfileToVulnerableCategory,
  normalizeDisabilityProfile,
} from "@/lib/disability-profile";
import { householdRepository } from "@/lib/prisma";
import {
  DEVICE_COOKIE_NAME,
  DeviceSessionPayload,
  verifyToken,
} from "@/lib/auth-security";

const MAX_FILE_BYTES = 12 * 1024 * 1024; // 12 MB

const PERIKSA_MODEL_CANDIDATES: Array<{ name: string; timeoutMs: number }> = [
  { name: "gemini-3.5-flash-lite", timeoutMs: 20000 },
  { name: "gemini-3.1-flash-lite", timeoutMs: 12000 },
  { name: "gemini-3-flash-preview", timeoutMs: 16000 },
];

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
  },
  required: [
    "detected_hazards",
    "spatial_observation_notes",
    "personal_advisory",
  ],
};

const FALLBACK_FINDINGS = [
  {
    hazard_code: "HAZ_IN_WARDROBE_UNANCHORED" as const,
    zone: "ZONE_INDOOR" as const,
    confidence: 0.94,
    visual_evidence:
      "Lemari pakaian tinggi di dekat tempat tidur tampak belum dikaitkan ke dinding.",
  },
  {
    hazard_code: "HAZ_IN_FLOOR_CLUTTER" as const,
    zone: "ZONE_INDOOR" as const,
    confidence: 0.9,
    visual_evidence:
      "Terdapat barang atau kabel di lantai yang mempersempit jalur menuju pintu kamar.",
  },
  {
    hazard_code: "HAZ_OUT_STEP_NO_RAMP" as const,
    zone: "ZONE_OUTDOOR" as const,
    confidence: 0.88,
    visual_evidence:
      "Undakan di teras atau pintu keluar belum memiliki papan miring (ramp).",
  },
];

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
    const disabilityProfile = normalizeDisabilityProfile(vulnerabilityType);
    const companionCount = Math.max(
      0,
      Number(formData.get("companion_count") ?? 1) || 0
    );

    const household = await householdRepository.findOrCreateHousehold({
      householdId,
      familyCode,
      rtCode,
      vulnerabilityType,
      companionCount,
    });

    const recentNotes = await householdRepository.getRecentNotes(household.id, 3);
    const historyContextText =
      recentNotes.length === 0
        ? "Ini adalah pemeriksaan foto pertama untuk rumah ini."
        : recentNotes
            .map(
              (n, idx) =>
                `Riwayat #${idx + 1} (${n.zone}, Status: ${
                  n.isResolved ? "SUDAH DIRAPIKAN" : "BELUM DIRAPIKAN"
                }, Skor Awal: ${n.scoreBefore}${
                  n.scoreAfter ? ` -> Skor Sesudah: ${n.scoreAfter}` : ""
                }): Temuan=[${n.verifiedHazards.join(", ")}]. Ringkasan="${
                  n.aiObservationNote
                }"`
            )
            .join("\n");

    const vulnerableCategory = mapProfileToVulnerableCategory(vulnerabilityType);

    const inspectionPrompt = `
PERAN:
Kamu adalah Penasihat Keselamatan Rumah Keluarga & Sensor Inspeksi Visual (standar BNPB & Kementerian PUPR).
Kamu menerima DUA foto secara bersamaan:
- FOTO 1 = Zona 1 (Kamar Tidur)
- FOTO 2 = Zona 2 (Teras, Pintu Keluar & Gang)

TUGAS UTAMA:
1. Periksa FOTO 1 khusus untuk rintangan di dalam kamar (kode ZONE_INDOOR) dan periksa FOTO 2 khusus untuk rintangan di teras/pintu/gang (kode ZONE_OUTDOOR).
2. ATURAN MUTLAK DETEKSI VISUAL: "detected_hazards" HANYA boleh berisi rintangan fisik yang BENAR-BENAR TERLIHAT JELAS di FOTO 1 dan FOTO 2 SAAT INI (confidence >= 0.72).
   - DILARANG KERAS menyalin, mengulang, atau mengarang temuan dari Riwayat Pemeriksaan Sebelumnya jika benda tersebut tidak tampak nyata di foto saat ini.
   - Jika ruangan terlihat bersih/aman, ATAU jika foto kosong/buram/gelap/tidak memperlihatkan ruangan secara jelas, kembalikan "detected_hazards": [] dan jelaskan apa adanya secara sopan di "spatial_observation_notes".
3. Tulis "visual_evidence" yang spesifik menjelaskan benda nyata apa yang terlihat di foto tersebut dalam 1 kalimat Bahasa Indonesia sehari-hari.
4. Tulis "spatial_observation_notes" (1-2 kalimat ringkasan faktual kondisi kedua foto saat ini dengan bahasa sopan dan menenangkan).
5. Susun "personal_advisory":
   - "personal_message": 1-2 kalimat saran hangat menyesuaikan kondisi penghuni (${vulnerabilityType}) dan jumlah pendamping (${companionCount} orang). Riwayat Pemeriksaan Sebelumnya HANYA boleh dipakai di sini (misalnya memberi apresiasi jika bahaya sebelumnya sudah tidak terlihat lagi di foto baru).
   - "priority_actions": tepat 3 langkah perbaikan paling mudah dan berdampak besar yang sesuai dengan temuan foto saat ini (atau 3 saran perawatan/foto ulang jika tidak ada temuan).

KONTEKS RUMAH TANGGA (${household.familyCode}):
- Kondisi Penghuni: ${vulnerabilityType} (${vulnerableCategory})
- Jumlah Pendamping di Rumah: ${companionCount} orang
- Riwayat Pemeriksaan Sebelumnya:
${historyContextText}

ATURAN BAHASA (WAJIB):
- Gunakan Bahasa Indonesia sehari-hari yang hangat, sopan untuk lansia/keluarga, dan praktis.
- DILARANG menggunakan istilah teknis/bahasa Inggris seperti "AI", "model", "confidence", "enum", "threshold", "dataset".

DAFTAR KODE BAHAYA RESMI STANDAR BNPB:
[ZONE_INDOOR - FOTO 1: Kamar Tidur]
- BED_UNDER_GLASS_WINDOW / HAZ_IN_BED_UNDER_GLASS_WINDOW: Kasur tepat di bawah jendela kaca lebar
- LOW_FLOOR_MATTRESS / HAZ_IN_LOW_FLOOR_MATTRESS: Kasur langsung di lantai tanpa dipan
- OVERHEAD_UNSECURED_OBJECT / HAZ_IN_OVERHEAD_UNSECURED_OBJECT: Kipas/rak/benda berat di atas kasur
- HAZ_IN_WARDROBE_UNANCHORED: Lemari pakaian tinggi belum dikaitkan/diangkur ke dinding
- HAZ_IN_FLOOR_CLUTTER: Barang/kabel berserakan di lantai menghalangi kursi roda/tongkat
- HAZ_IN_BED_EXIT_BLOCKED: Samping tempat tidur sempit (<90 cm) terhimpit perabot
- HAZ_IN_OVERHEAD_HEAVY: Cermin/pigura berat di atas kepala kasur
- HAZ_IN_SLIPPERY_CARPET: Karpet licin atau tepian terlipat
- HAZ_IN_ELECTRICAL_OVERLOAD: Colokan listrik menumpuk dekat kasur

[ZONE_OUTDOOR - FOTO 2: Teras, Pintu & Gang]
- HIGH_STEP_NO_RAMP / HAZ_OUT_STEP_NO_RAMP: Undakan/tangga pintu keluar tanpa papan miring (ramp)
- UNEVEN_SURFACE_OR_DEBRIS / HAZ_OUT_UNEVEN_SURFACE_OR_DEBRIS: Lantai teras/gang berlubang atau berpuing
- HAZ_OUT_POT_CLUTTER_GANG: Barang/pot menumpuk mempersempit jalan keluar (<90 cm)
- HAZ_OUT_OPEN_DRAINAGE: Saluran got terbuka tanpa penutup di depan pintu
- HAZ_OUT_VEHICLE_OBSTACLE: Motor/gerobak parkir menghalangi pintu keluar
- HAZ_OUT_SLIPPERY_TILES: Keramik teras licin tanpa alas anti-slip
- HAZ_OUT_LOW_CANOPY_WIRES: Kabel/kanopi rendah di jalur keluar
`;

    let detectedHazards: Array<{
      hazard_code: (typeof ALL_HAZARD_CODES)[number];
      zone: "ZONE_INDOOR" | "ZONE_OUTDOOR";
      confidence: number;
      visual_evidence: string;
    }> = [];
    let observationNote =
      "Kamar tidur dan jalur keluar telah diperiksa sesuai pedoman keselamatan rumah BNPB.";
    let personalMessage =
      "Rapikan langkah paling mudah terlebih dahulu agar jalur keluar rumah aman saat darurat.";
    let priorityActions: string[] = [
      "Kaitkan lemari tinggi di kamar tidur ke dinding agar tidak mudah roboh.",
      "Rapikan barang atau kabel di lantai menuju pintu keluar.",
      "Siapkan papan miring (ramp) pada undakan teras dan pastikan jalur selebar minimal 90 cm.",
    ];
    let aiSucceeded = false;

    if (process.env.GEMINI_API_KEY) {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const parts = [
        { text: "FOTO 1 (ZONA 1 — KAMAR TIDUR):" },
        { inlineData: { mimeType: kamarMime, data: kamarBase64 } },
        { text: "FOTO 2 (ZONA 2 — TERAS, PINTU & GANG):" },
        { inlineData: { mimeType: terasMime, data: terasBase64 } },
        { text: inspectionPrompt },
      ];

      for (const candidate of PERIKSA_MODEL_CANDIDATES) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), candidate.timeoutMs);
        try {
          const response = await ai.models.generateContent({
            model: candidate.name,
            contents: [{ role: "user", parts }],
            config: {
              responseMimeType: "application/json",
              responseSchema: sensorSchema,
              temperature: 0.15,
              abortSignal: controller.signal,
            },
          });
          clearTimeout(timer);

          if (!response.text) continue;
          const parsed = JSON.parse(response.text);

          // Normalisasi & deduplikasi kode bahaya berdasarkan katalog BNPB
          const seenCodes = new Set<string>();
          const rawList = Array.isArray(parsed.detected_hazards)
            ? parsed.detected_hazards
            : [];

          detectedHazards = [];
          for (const h of rawList) {
            if (typeof h?.hazard_code !== "string") continue;
            const cat = getHazardByCode(h.hazard_code);
            if (!cat) continue;
            if (typeof h.confidence === "number" && h.confidence < 0.72) {
              continue;
            }
            if (seenCodes.has(cat.code)) continue;
            seenCodes.add(cat.code);

            detectedHazards.push({
              hazard_code: cat.code as (typeof ALL_HAZARD_CODES)[number],
              zone: cat.zone,
              confidence: typeof h.confidence === "number" ? h.confidence : 0.85,
              visual_evidence:
                typeof h.visual_evidence === "string" &&
                h.visual_evidence.trim().length > 3
                  ? h.visual_evidence.trim()
                  : cat.name_id,
            });
          }

          if (
            typeof parsed.spatial_observation_notes === "string" &&
            parsed.spatial_observation_notes.trim().length > 0
          ) {
            observationNote = parsed.spatial_observation_notes.trim();
          } else if (detectedHazards.length === 0) {
            observationNote =
              "Kamar tidur dan jalur pintu keluar terlihat rapi dan tidak ditemukan rintangan besar.";
          }

          if (
            typeof parsed.personal_advisory?.personal_message === "string" &&
            parsed.personal_advisory.personal_message.trim().length > 0
          ) {
            personalMessage = parsed.personal_advisory.personal_message.trim();
          }

          if (
            Array.isArray(parsed.personal_advisory?.priority_actions) &&
            parsed.personal_advisory.priority_actions.length > 0
          ) {
            priorityActions = parsed.personal_advisory.priority_actions
              .filter((s: unknown): s is string => typeof s === "string" && s.trim().length > 0)
              .slice(0, 3);
          } else if (detectedHazards.length > 0) {
            priorityActions = detectedHazards
              .slice(0, 3)
              .map((d) => getHazardByCode(d.hazard_code)?.official_mitigation || d.visual_evidence);
          } else {
            priorityActions = [
              "Pertahankan jalur dari tempat tidur ke pintu keluar tetap selebar minimal 90 cm.",
              "Simpan Tas Siaga berisi obat rutin, senter, dan peluit di dekat pintu utama.",
              "Lakukan pemeriksaan ulang setiap 3 bulan atau saat menata ulang perabot.",
            ];
          }

          aiSucceeded = true;
          break;
        } catch {
          clearTimeout(timer);
          // Coba model berikutnya dalam fallback chain
        }
      }
    }

    // Hapus segera referensi data foto dari RAM
    kamarBase64 = null;
    terasBase64 = null;

    // Hanya gunakan fallback BNPB jika seluruh model tidak merespons (JANGAN menimpa kamar bersih!)
    if (!aiSucceeded) {
      detectedHazards = [...FALLBACK_FINDINGS];
      observationNote =
        "Koneksi sedang padat. Menampilkan daftar periksa standar keselamatan rumah BNPB untuk Anda cocokkan.";
    }

    const confirmedHazards = initializeConfirmedHazards(detectedHazards);
    const triage = calculateDeterministicTriage({
      category: vulnerableCategory,
      healthyHelpersCount: companionCount,
      confirmedHazards,
      disabilityProfile,
    });

    const initialScore = Math.round(triage.finalScore);

    // Simpan hanya ringkasan teks (bukan foto) ke database rumah
    const saved = await householdRepository.createCaptureNoteWithAdvisory({
      householdId: household.id,
      zone: "KAMAR",
      verifiedHazards: detectedHazards.map((d) => d.hazard_code),
      aiObservationNote: observationNote,
      scoreBefore: initialScore,
      personalMessage,
      priorityActions: priorityActions.slice(0, 3),
      publicLogisticsLabel: triage.public_dispatch_note,
    });

    const findings = detectedHazards.map((item) => {
      const cat = getHazardByCode(item.hazard_code);
      return {
        code: item.hazard_code,
        zone: item.zone === "ZONE_OUTDOOR" ? "TERAS" : "KAMAR",
        label: cat?.name_id || item.visual_evidence,
        detail: item.visual_evidence || cat?.official_mitigation || "",
        mitigation: cat?.official_mitigation || "",
        adaptiveTip: cat
          ? getAdaptiveSopForHazard(cat, disabilityProfile)
          : undefined,
        timeEstimate: cat?.quick_fix_time_estimate || "15 menit",
        riskLevel: cat?.risk_level || "MEDIUM",
        weight: cat?.weight ?? 15,
      };
    });

    return NextResponse.json({
      success: true,
      photosDeleted: true,
      isFallback: !aiSucceeded,
      noteId: saved.note.id,
      score: initialScore,
      disabilityProfile,
      observationNote,
      personalMessage,
      adaptiveSop: triage.adaptive_sop,
      publicDispatchNote: triage.public_dispatch_note,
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
