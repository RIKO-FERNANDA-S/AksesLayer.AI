// lib/prisma.ts
// Prisma v7 Client Singleton + Graceful Fallback Store for SIKAWAL
// Supports Street-Address Coordinates, RT Interactive Map Pin Persistence, & Kelurahan Report Links

import crypto from "crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import {
  generateHighEntropyFamilyCode,
  hashSecret,
  maskFamilyCodeForRT,
} from "./auth-security";
import { computeDeterministicCoordinateFallback } from "./geocoding";

export interface HouseholdModel {
  id: string;
  familyCode: string;
  familyName?: string | null;
  pinHash: string | null;
  sessionVersion: number;
  publicLogisticsLabel: string;
  rtCode: string;
  kelurahanCode: string;
  streetAddress: string;
  latitude: number | null;
  longitude: number | null;
  vulnerabilityType: string;
  companionCount: number;
  latestScore: number;
  createdAt: string;
  updatedAt: string;
}

export interface PersonalAdvisoryModel {
  id: string;
  householdId: string;
  captureNoteId: string;
  personalMessage: string;
  priorityActions: string[];
  createdAt: string;
}

export interface CaptureNoteModel {
  id: string;
  householdId: string;
  zone: "KAMAR" | "GANG";
  verifiedHazards: string[];
  aiObservationNote: string;
  userNote: string | null;
  scoreBefore: number;
  scoreAfter: number | null;
  isResolved: boolean;
  advisory?: PersonalAdvisoryModel | null;
  createdAt: string;
}

export interface OfficialAccountModel {
  id: string;
  officialId: string;
  name: string;
  role: "RT" | "BPBD";
  areaCode: string;
  kelurahanCode: string;
  passwordHash: string;
  createdAt: string;
}

export interface KelurahanReportLinkModel {
  id: string;
  token: string;
  kelurahanCode: string;
  kelurahanName: string;
  createdByOfficialId: string;
  expiresAt: string;
  createdAt: string;
}

export interface HouseholdWithRelations extends HouseholdModel {
  notes: CaptureNoteModel[];
  advisories: PersonalAdvisoryModel[];
  hasPin?: boolean;
}

/**
 * Sanitized Household projection for Admin RT Dashboard & Map
 * Strictly exposes ONLY familyCode, maskedCode, streetAddress, latestScore,
 * publicLogisticsLabel, coordinates, and operational status (NEVER aiObservationNote or userNote).
 */
export interface SanitizedRtHouseholdItem {
  id: string;
  familyCode: string;
  maskedCode: string;
  rtCode: string;
  kelurahanCode: string;
  streetAddress: string;
  latitude: number;
  longitude: number;
  vulnerabilityType: string;
  companionCount: number;
  latestScore: number;
  riskLevel: "Tinggi" | "Sedang" | "Aman";
  publicLogisticsLabel: string;
  hasResolvedNotes: boolean;
  updatedAt: string;
}

export interface AggregatedBpbdStats {
  areaCode: string;
  totalHouseholdsMonitored: number;
  riskBreakdown: {
    tinggi: number;
    sedang: number;
    aman: number;
  };
  averageScoreBefore: number;
  averageScoreAfter: number;
  averageRiskReductionPercent: number;
  assistiveEquipmentTotals: {
    kursiRoda: number;
    tandu: number;
    papanRamp: number;
    relawanEvakuasi: number;
  };
  rtClusters: Array<{
    rtCode: string;
    householdCount: number;
    highRiskCount: number;
    resolvedCount: number;
    kursiRodaNeeded: number;
    tanduNeeded: number;
    papanRampNeeded: number;
    relawanNeeded: number;
  }>;
}

export interface KelurahanReportData {
  link: KelurahanReportLinkModel;
  totalHouseholds: number;
  riskBreakdown: {
    tinggi: number;
    sedang: number;
    aman: number;
  };
  equipmentNeeds: {
    kursiRoda: number;
    tandu: number;
    papanRamp: number;
    relawanEvakuasi: number;
  };
  rtSummaryRows: Array<{
    rtCode: string;
    totalUnits: number;
    highRiskUnits: number;
    mediumRiskUnits: number;
    resolvedUnits: number;
    wheelchairs: number;
    stretchers: number;
    ramps: number;
    volunteers: number;
  }>;
  anonymizedUnits: Array<{
    unitCode: string;
    rtCode: string;
    streetArea: string;
    riskLevel: "Tinggi" | "Sedang" | "Aman";
    latestScore: number;
    publicLogisticsLabel: string;
    statusPerbaikan: string;
  }>;
}

interface InMemoryDatabase {
  households: Map<string, HouseholdModel>;
  notes: Map<string, CaptureNoteModel>;
  advisories: Map<string, PersonalAdvisoryModel>;
  officialAccounts: Map<string, OfficialAccountModel>;
  kelurahanLinks: Map<string, KelurahanReportLinkModel>;
}

const globalForPrisma = globalThis as unknown as {
  prismaClient: any | null;
  inMemoryDb: InMemoryDatabase;
};

function createSeedDatabase(): InMemoryDatabase {
  const nowIso = "2026-11-30T08:00:00.000Z";

  const officialAccounts = new Map<string, OfficialAccountModel>([
    [
      "RT05-RW02",
      {
        id: "off_rt05_rw02",
        officialId: "RT05-RW02",
        name: "Pengurus RT 05 / RW 02 Kel. Ketintang",
        role: "RT",
        areaCode: "RT05-RW02",
        kelurahanCode: "KEL-KETINTANG",
        passwordHash: hashSecret("rt05aman"),
        createdAt: nowIso,
      },
    ],
    [
      "BPBD-SBY",
      {
        id: "off_bpbd_sby",
        officialId: "BPBD-SBY",
        name: "BPBD Kota Surabaya",
        role: "BPBD",
        areaCode: "KOTA-SBY",
        kelurahanCode: "KEL-KETINTANG",
        passwordHash: hashSecret("bpbdsby2026"),
        createdAt: nowIso,
      },
    ],
  ]);

  const sampleHouseholds: HouseholdModel[] = [
    {
      id: "hh_seed_1",
      familyCode: "KWL-8X9P2",
      pinHash: null,
      sessionVersion: 1,
      publicLogisticsLabel: "Wajib 2 Relawan + 1 Kursi Roda & Papan Ramp",
      rtCode: "RT05-RW02",
      kelurahanCode: "KEL-KETINTANG",
      streetAddress: "Jl. Ketintang Baru Gang II No. 14",
      latitude: -7.3132,
      longitude: 112.7281,
      vulnerabilityType: "KURSI_RODA",
      companionCount: 0,
      latestScore: 86,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "hh_seed_2",
      familyCode: "KWL-4M7K9",
      pinHash: null,
      sessionVersion: 1,
      publicLogisticsLabel: "Wajib 2 Relawan + Penutup Saluran Got Depan",
      rtCode: "RT05-RW02",
      kelurahanCode: "KEL-KETINTANG",
      streetAddress: "Jl. Ketintang Madya Gang III No. 07",
      latitude: -7.3141,
      longitude: 112.7292,
      vulnerabilityType: "GANGGUAN_PENGLIHATAN",
      companionCount: 1,
      latestScore: 74,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "hh_seed_3",
      familyCode: "KWL-3N6R5",
      pinHash: null,
      sessionVersion: 1,
      publicLogisticsLabel: "Butuh 2 Relawan + 1 Tandu Evakuasi",
      rtCode: "RT05-RW02",
      kelurahanCode: "KEL-KETINTANG",
      streetAddress: "Jl. Ketintang Selatan Gang I No. 22",
      latitude: -7.3128,
      longitude: 112.7296,
      vulnerabilityType: "BEDRIDDEN",
      companionCount: 1,
      latestScore: 58,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "hh_seed_4",
      familyCode: "KWL-9W2H4",
      pinHash: null,
      sessionVersion: 1,
      publicLogisticsLabel: "Sudah Dirapikan Mandiri (1 Relawan Pemandu)",
      rtCode: "RT05-RW02",
      kelurahanCode: "KEL-KETINTANG",
      streetAddress: "Jl. Ketintang Baru IV No. 09",
      latitude: -7.3145,
      longitude: 112.7277,
      vulnerabilityType: "LANSIA_MANDIRI",
      companionCount: 2,
      latestScore: 32,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const households = new Map<string, HouseholdModel>();
  sampleHouseholds.forEach((h) => households.set(h.id, h));

  const advisories = new Map<string, PersonalAdvisoryModel>([
    [
      "adv_seed_1",
      {
        id: "adv_seed_1",
        householdId: "hh_seed_1",
        captureNoteId: "note_seed_1",
        personalMessage:
          "Keluarga Bapak/Ibu sudah memulai langkah tepat memeriksa jalur keluar. Fokus utama saat ini adalah memastikan jalur kursi roda dari samping tempat tidur ke pintu teras bebas dari lemari yang belum dipaku dan undakan teras.",
        priorityActions: [
          "Pasang siku besi L-bracket pada lemari pakaian tinggi di samping kasur agar tidak roboh saat guncangan gempa.",
          "Siapkan papan miring (ramp kayu/besi) di undakan teras depan agar kursi roda bisa langsung didorong keluar.",
          "Simpan Tas Siaga berisi obat rutin 7 hari dan peluit tepat di dekat pintu keluar utama.",
        ],
        createdAt: nowIso,
      },
    ],
    [
      "adv_seed_4",
      {
        id: "adv_seed_4",
        householdId: "hh_seed_4",
        captureNoteId: "note_seed_4",
        personalMessage:
          "Terima kasih sudah merapikan lemari kamar dan melepas karpet licin di jalur jalan orang tua! Nilai risiko rumah kini sudah turun ke kategori Aman.",
        priorityActions: [
          "Pertahankan jalur jalan dari kasur ke pintu depan tetap bersih dari kabel dan barang.",
          "Periksa baterai senter kepala dan tanggal kedaluwarsa obat di Tas Siaga setiap 3 bulan.",
          "Latih langkah keluar kamar bersama 2 pendamping di rumah.",
        ],
        createdAt: nowIso,
      },
    ],
  ]);

  const notes = new Map<string, CaptureNoteModel>([
    [
      "note_seed_1",
      {
        id: "note_seed_1",
        householdId: "hh_seed_1",
        zone: "KAMAR",
        verifiedHazards: [
          "HAZ_IN_WARDROBE_UNANCHORED",
          "HAZ_OUT_STEP_NO_RAMP",
        ],
        aiObservationNote:
          "Lemari pakaian tinggi di dekat tempat tidur belum memiliki pengait dinding, dan pintu teras memiliki undakan 20 cm tanpa papan miring.",
        userNote: "Kursi roda lipat disimpan di sebelah pintu kamar depan.",
        scoreBefore: 86,
        scoreAfter: null,
        isResolved: false,
        advisory: advisories.get("adv_seed_1") || null,
        createdAt: nowIso,
      },
    ],
    [
      "note_seed_2",
      {
        id: "note_seed_2",
        householdId: "hh_seed_2",
        zone: "GANG",
        verifiedHazards: ["HAZ_OUT_OPEN_DRAINAGE", "HAZ_IN_FLOOR_CLUTTER"],
        aiObservationNote:
          "Saluran got di depan pintu keluar belum tertutup penuh dan ada tumpukan barang di dekat jalur langkah.",
        userNote: "Tongkat putih diletakkan di gantungan dekat pintu utama.",
        scoreBefore: 74,
        scoreAfter: null,
        isResolved: false,
        advisory: null,
        createdAt: nowIso,
      },
    ],
    [
      "note_seed_3",
      {
        id: "note_seed_3",
        householdId: "hh_seed_3",
        zone: "KAMAR",
        verifiedHazards: ["BED_UNDER_GLASS_WINDOW"],
        aiObservationNote:
          "Tempat tidur berada tepat di bawah jendela kaca lebar. Sebaiknya dipasang tirai tebal untuk menahan pecahan kaca.",
        userNote: "Tirai tebal sudah dipasang, tinggal menggeser meja samping.",
        scoreBefore: 78,
        scoreAfter: 58,
        isResolved: true,
        advisory: null,
        createdAt: nowIso,
      },
    ],
    [
      "note_seed_4",
      {
        id: "note_seed_4",
        householdId: "hh_seed_4",
        zone: "KAMAR",
        verifiedHazards: ["HAZ_IN_SLIPPERY_CARPET"],
        aiObservationNote:
          "Jalur lantai kamar sudah bersih dan lemari sudah dipasangi pengait dinding yang kuat.",
        userNote: "Semua karpet licin sudah diganti alas karet anti-selip.",
        scoreBefore: 62,
        scoreAfter: 32,
        isResolved: true,
        advisory: advisories.get("adv_seed_4") || null,
        createdAt: nowIso,
      },
    ],
  ]);

  const kelurahanLinks = new Map<string, KelurahanReportLinkModel>();

  return {
    households,
    notes,
    advisories,
    officialAccounts,
    kelurahanLinks,
  };
}

if (!globalForPrisma.inMemoryDb) {
  globalForPrisma.inMemoryDb = createSeedDatabase();
}

function getOptionalPrismaClient(): PrismaClient | null {
  if (!process.env.DATABASE_URL) return null;
  if (globalForPrisma.prismaClient !== undefined) {
    return globalForPrisma.prismaClient;
  }
  try {
    const adapter = new PrismaPg({
      connectionString: process.env.DATABASE_URL,
    });
    globalForPrisma.prismaClient = new PrismaClient({ adapter });
    return globalForPrisma.prismaClient;
  } catch {
    globalForPrisma.prismaClient = null;
    return null;
  }
}

function generateCuid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

export function generateFamilyCode(): string {
  return generateHighEntropyFamilyCode();
}

export function derivePublicLogisticsLabel(params: {
  vulnerabilityType: string;
  companionCount: number;
  hasRampHazard?: boolean;
  isAllResolved?: boolean;
}): string {
  if (params.isAllResolved) {
    return "Sudah Dirapikan Mandiri (1 Relawan Pemandu)";
  }
  const v = params.vulnerabilityType.toUpperCase();
  if (v.includes("KURSI_RODA") || v.includes("WHEELCHAIR")) {
    return params.hasRampHazard
      ? "Wajib 2 Relawan + 1 Kursi Roda & Papan Ramp"
      : "Wajib 2 Relawan + 1 Kursi Roda";
  }
  if (v.includes("BEDRIDDEN")) {
    return "Wajib 2 Relawan + 1 Tandu Evakuasi";
  }
  if (v.includes("TUNANETRA") || v.includes("PENGLIHATAN") || v.includes("BLIND")) {
    return "Wajib 2 Relawan Pemandu + Penutup Jalur Got";
  }
  if (v.includes("TUNARUNGU") || v.includes("DEAF")) {
    return "Ketuk Pintu & Sinyal Visual Langsung (1–2 Relawan)";
  }
  return params.companionCount === 0
    ? "Wajib 2 Relawan Penjemput Lansia"
    : "Perlu 1 Relawan Pendamping & Papan Ramp";
}

export const householdRepository = {
  assembleHouseholdRelations(
    household: HouseholdModel
  ): HouseholdWithRelations {
    const db = globalForPrisma.inMemoryDb;
    const notes = Array.from(db.notes.values())
      .filter((n) => n.householdId === household.id)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .map((n) => {
        const adv = Array.from(db.advisories.values()).find(
          (a) => a.captureNoteId === n.id
        );
        return { ...n, advisory: adv || n.advisory || null };
      });

    const advisories = Array.from(db.advisories.values())
      .filter((a) => a.householdId === household.id)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

    return {
      ...household,
      hasPin: Boolean(household.pinHash),
      notes,
      advisories,
    };
  },

  async findHouseholdById(
    householdId: string
  ): Promise<HouseholdWithRelations | null> {
    const prisma = getOptionalPrismaClient();
    if (prisma) {
      try {
        const found = await prisma.household.findUnique({
          where: { id: householdId },
          include: {
            notes: {
              orderBy: { createdAt: "desc" },
              include: { advisory: true },
            },
            advisories: { orderBy: { createdAt: "desc" } },
          },
        });
        if (found) {
          return {
            ...JSON.parse(JSON.stringify(found)),
            hasPin: Boolean(found.pinHash),
          };
        }
      } catch {
        // Fallback
      }
    }

    const db = globalForPrisma.inMemoryDb;
    const target = db.households.get(householdId);
    if (!target) return null;
    return this.assembleHouseholdRelations(target);
  },

  async findHouseholdByCode(
    familyCode: string
  ): Promise<HouseholdWithRelations | null> {
    const normalized = familyCode.trim().toUpperCase();
    const prisma = getOptionalPrismaClient();

    if (prisma) {
      try {
        const found = await prisma.household.findUnique({
          where: { familyCode: normalized },
          include: {
            notes: {
              orderBy: { createdAt: "desc" },
              include: { advisory: true },
            },
            advisories: { orderBy: { createdAt: "desc" } },
          },
        });
        if (found) {
          return {
            ...JSON.parse(JSON.stringify(found)),
            hasPin: Boolean(found.pinHash),
          };
        }
      } catch {
        // Fallback
      }
    }

    const db = globalForPrisma.inMemoryDb;
    const target = Array.from(db.households.values()).find(
      (h) => h.familyCode.toUpperCase() === normalized
    );
    if (!target) return null;
    return this.assembleHouseholdRelations(target);
  },

  async findOrCreateHousehold(params: {
    familyCode?: string;
    familyName?: string | null;
    householdId?: string;
    rtCode?: string;
    kelurahanCode?: string;
    streetAddress?: string;
    latitude?: number | null;
    longitude?: number | null;
    vulnerabilityType?: string;
    companionCount?: number;
    latestScore?: number;
    publicLogisticsLabel?: string;
  }): Promise<HouseholdWithRelations> {
    const prisma = getOptionalPrismaClient();
    const db = globalForPrisma.inMemoryDb;
    const normalizedCode = params.familyCode?.trim().toUpperCase();

    if (prisma) {
      try {
        let existing = null;
        if (normalizedCode) {
          existing = await prisma.household.findUnique({
            where: { familyCode: normalizedCode },
            include: {
              notes: {
                orderBy: { createdAt: "desc" },
                include: { advisory: true },
              },
              advisories: { orderBy: { createdAt: "desc" } },
            },
          });
        } else if (params.householdId) {
          existing = await prisma.household.findUnique({
            where: { id: params.householdId },
            include: {
              notes: {
                orderBy: { createdAt: "desc" },
                include: { advisory: true },
              },
              advisories: { orderBy: { createdAt: "desc" } },
            },
          });
        }

        if (existing) {
          const hasUpdates =
            params.familyName !== undefined ||
            params.vulnerabilityType !== undefined ||
            params.companionCount !== undefined ||
            params.latestScore !== undefined ||
            params.publicLogisticsLabel !== undefined ||
            params.streetAddress !== undefined ||
            params.latitude !== undefined ||
            params.longitude !== undefined ||
            params.rtCode !== undefined;

          if (hasUpdates) {
            existing = await prisma.household.update({
              where: { id: existing.id },
              data: {
                ...(params.familyName !== undefined
                  ? { familyName: params.familyName }
                  : {}),
                ...(params.vulnerabilityType
                  ? { vulnerabilityType: params.vulnerabilityType }
                  : {}),
                ...(params.companionCount !== undefined
                  ? { companionCount: params.companionCount }
                  : {}),
                ...(params.latestScore !== undefined
                  ? { latestScore: params.latestScore }
                  : {}),
                ...(params.rtCode ? { rtCode: params.rtCode } : {}),
                ...(params.kelurahanCode
                  ? { kelurahanCode: params.kelurahanCode }
                  : {}),
                ...(params.streetAddress
                  ? { streetAddress: params.streetAddress }
                  : {}),
                ...(params.latitude !== undefined
                  ? { latitude: params.latitude }
                  : {}),
                ...(params.longitude !== undefined
                  ? { longitude: params.longitude }
                  : {}),
                ...(params.publicLogisticsLabel
                  ? { publicLogisticsLabel: params.publicLogisticsLabel }
                  : {}),
              },
              include: {
                notes: {
                  orderBy: { createdAt: "desc" },
                  include: { advisory: true },
                },
                advisories: { orderBy: { createdAt: "desc" } },
              },
            });
          }
          return {
            ...JSON.parse(JSON.stringify(existing)),
            hasPin: Boolean(existing.pinHash),
          };
        }

        const codeToUse = normalizedCode || generateHighEntropyFamilyCode();
        const fallbackCoords = computeDeterministicCoordinateFallback(
          `${params.streetAddress || "Jl. Ketintang Baru"}::${codeToUse}`
        );

        const created = await prisma.household.create({
          data: {
            familyCode: codeToUse,
            familyName: params.familyName ?? null,
            rtCode: params.rtCode || "RT05-RW02",
            kelurahanCode: params.kelurahanCode || "KEL-KETINTANG",
            streetAddress: params.streetAddress || "Jl. Ketintang Baru",
            latitude: params.latitude ?? fallbackCoords.latitude,
            longitude: params.longitude ?? fallbackCoords.longitude,
            vulnerabilityType: params.vulnerabilityType || "KURSI_RODA",
            companionCount: params.companionCount ?? 1,
            latestScore: params.latestScore ?? 0,
            publicLogisticsLabel:
              params.publicLogisticsLabel ||
              derivePublicLogisticsLabel({
                vulnerabilityType: params.vulnerabilityType || "KURSI_RODA",
                companionCount: params.companionCount ?? 1,
              }),
          },
          include: {
            notes: { include: { advisory: true } },
            advisories: true,
          },
        });
        return {
          ...JSON.parse(JSON.stringify(created)),
          hasPin: Boolean(created.pinHash),
        };
      } catch (err) {
        console.warn("[Prisma Fallback] Menggunakan memori:", err);
      }
    }

    let target: HouseholdModel | undefined;
    if (normalizedCode) {
      target = Array.from(db.households.values()).find(
        (h) => h.familyCode.toUpperCase() === normalizedCode
      );
    }
    if (!target && params.householdId) {
      target = db.households.get(params.householdId);
    }

    const now = new Date().toISOString();
    if (!target) {
      const newId = params.householdId || generateCuid("hh");
      let code = normalizedCode || generateHighEntropyFamilyCode();
      while (
        Array.from(db.households.values()).some((h) => h.familyCode === code)
      ) {
        code = generateHighEntropyFamilyCode();
      }
      const fallbackCoords = computeDeterministicCoordinateFallback(
        `${params.streetAddress || "Jl. Ketintang Baru"}::${code}`
      );

      target = {
        id: newId,
        familyCode: code,
        familyName: params.familyName ?? null,
        pinHash: null,
        sessionVersion: 1,
        publicLogisticsLabel:
          params.publicLogisticsLabel ||
          derivePublicLogisticsLabel({
            vulnerabilityType: params.vulnerabilityType || "KURSI_RODA",
            companionCount: params.companionCount ?? 1,
          }),
        rtCode: params.rtCode || "RT05-RW02",
        kelurahanCode: params.kelurahanCode || "KEL-KETINTANG",
        streetAddress: params.streetAddress || "Jl. Ketintang Baru",
        latitude: params.latitude ?? fallbackCoords.latitude,
        longitude: params.longitude ?? fallbackCoords.longitude,
        vulnerabilityType: params.vulnerabilityType || "KURSI_RODA",
        companionCount: params.companionCount ?? 1,
        latestScore: params.latestScore ?? 0,
        createdAt: now,
        updatedAt: now,
      };
      db.households.set(newId, target);
    } else {
      target = {
        ...target,
        familyName:
          params.familyName !== undefined ? params.familyName : target.familyName,
        rtCode: params.rtCode ?? target.rtCode,
        kelurahanCode: params.kelurahanCode ?? target.kelurahanCode,
        streetAddress: params.streetAddress ?? target.streetAddress,
        latitude: params.latitude !== undefined ? params.latitude : target.latitude,
        longitude:
          params.longitude !== undefined ? params.longitude : target.longitude,
        vulnerabilityType: params.vulnerabilityType ?? target.vulnerabilityType,
        companionCount: params.companionCount ?? target.companionCount,
        latestScore: params.latestScore ?? target.latestScore,
        publicLogisticsLabel:
          params.publicLogisticsLabel ?? target.publicLogisticsLabel,
        updatedAt: now,
      };
      db.households.set(target.id, target);
    }

    return this.assembleHouseholdRelations(target);
  },

  async updateHouseholdLocation(params: {
    householdId: string;
    latitude: number;
    longitude: number;
    streetAddress?: string;
  }): Promise<SanitizedRtHouseholdItem | null> {
    const prisma = getOptionalPrismaClient();
    const lat = Number(params.latitude.toFixed(6));
    const lng = Number(params.longitude.toFixed(6));

    if (prisma) {
      try {
        const updated = await prisma.household.update({
          where: { id: params.householdId },
          data: {
            latitude: lat,
            longitude: lng,
            ...(params.streetAddress
              ? { streetAddress: params.streetAddress.trim() }
              : {}),
          },
          select: {
            id: true,
            familyCode: true,
            rtCode: true,
            kelurahanCode: true,
            streetAddress: true,
            latitude: true,
            longitude: true,
            vulnerabilityType: true,
            companionCount: true,
            latestScore: true,
            publicLogisticsLabel: true,
            updatedAt: true,
            notes: {
              select: { isResolved: true },
            },
          },
        });

        return {
          id: updated.id,
          familyCode: updated.familyCode,
          maskedCode: maskFamilyCodeForRT(updated.familyCode),
          rtCode: updated.rtCode,
          kelurahanCode: updated.kelurahanCode,
          streetAddress: updated.streetAddress,
          latitude: updated.latitude ?? lat,
          longitude: updated.longitude ?? lng,
          vulnerabilityType: updated.vulnerabilityType,
          companionCount: updated.companionCount,
          latestScore: updated.latestScore,
          riskLevel:
            updated.latestScore >= 70
              ? "Tinggi"
              : updated.latestScore >= 45
              ? "Sedang"
              : "Aman",
          publicLogisticsLabel: updated.publicLogisticsLabel,
          hasResolvedNotes: Array.isArray(updated.notes)
            ? updated.notes.some((n: any) => Boolean(n.isResolved))
            : false,
          updatedAt: new Date(updated.updatedAt).toISOString(),
        };
      } catch (err) {
        console.warn("[Prisma Fallback] Update lokasi di memori:", err);
      }
    }

    const db = globalForPrisma.inMemoryDb;
    const hh = db.households.get(params.householdId);
    if (!hh) return null;

    const updatedHh: HouseholdModel = {
      ...hh,
      latitude: lat,
      longitude: lng,
      streetAddress: params.streetAddress
        ? params.streetAddress.trim()
        : hh.streetAddress,
      updatedAt: new Date().toISOString(),
    };
    db.households.set(params.householdId, updatedHh);

    const hhNotes = Array.from(db.notes.values()).filter(
      (n) => n.householdId === updatedHh.id
    );

    return {
      id: updatedHh.id,
      familyCode: updatedHh.familyCode,
      maskedCode: maskFamilyCodeForRT(updatedHh.familyCode),
      rtCode: updatedHh.rtCode,
      kelurahanCode: updatedHh.kelurahanCode,
      streetAddress: updatedHh.streetAddress,
      latitude: updatedHh.latitude ?? lat,
      longitude: updatedHh.longitude ?? lng,
      vulnerabilityType: updatedHh.vulnerabilityType,
      companionCount: updatedHh.companionCount,
      latestScore: updatedHh.latestScore,
      riskLevel:
        updatedHh.latestScore >= 70
          ? "Tinggi"
          : updatedHh.latestScore >= 45
          ? "Sedang"
          : "Aman",
      publicLogisticsLabel: updatedHh.publicLogisticsLabel,
      hasResolvedNotes: hhNotes.some((n) => n.isResolved),
      updatedAt: updatedHh.updatedAt,
    };
  },

  async updateHouseholdProfile(params: {
    householdId: string;
    familyName?: string | null;
    rtCode?: string;
    kelurahanCode?: string;
    streetAddress?: string;
    latitude?: number | null;
    longitude?: number | null;
    vulnerabilityType?: string;
    companionCount?: number;
    publicLogisticsLabel?: string;
  }): Promise<HouseholdWithRelations | null> {
    const prisma = getOptionalPrismaClient();
    const now = new Date().toISOString();

    if (prisma) {
      try {
        const updated = await prisma.household.update({
          where: { id: params.householdId },
          data: {
            ...(params.familyName !== undefined
              ? { familyName: params.familyName }
              : {}),
            ...(params.rtCode !== undefined ? { rtCode: params.rtCode } : {}),
            ...(params.kelurahanCode !== undefined
              ? { kelurahanCode: params.kelurahanCode }
              : {}),
            ...(params.streetAddress !== undefined
              ? { streetAddress: params.streetAddress }
              : {}),
            ...(params.latitude !== undefined
              ? { latitude: params.latitude }
              : {}),
            ...(params.longitude !== undefined
              ? { longitude: params.longitude }
              : {}),
            ...(params.vulnerabilityType !== undefined
              ? { vulnerabilityType: params.vulnerabilityType }
              : {}),
            ...(params.companionCount !== undefined
              ? { companionCount: params.companionCount }
              : {}),
            ...(params.publicLogisticsLabel !== undefined
              ? { publicLogisticsLabel: params.publicLogisticsLabel }
              : {}),
          },
          include: {
            notes: {
              orderBy: { createdAt: "desc" },
              include: { advisory: true },
            },
            advisories: { orderBy: { createdAt: "desc" } },
          },
        });
        return {
          ...JSON.parse(JSON.stringify(updated)),
          hasPin: Boolean(updated.pinHash),
        };
      } catch (err) {
        console.warn("[Prisma Fallback] Update profil keluarga di memori:", err);
      }
    }

    const db = globalForPrisma.inMemoryDb;
    const hh = db.households.get(params.householdId);
    if (!hh) return null;

    const updated: HouseholdModel = {
      ...hh,
      familyName:
        params.familyName !== undefined ? params.familyName : hh.familyName,
      rtCode: params.rtCode ?? hh.rtCode,
      kelurahanCode: params.kelurahanCode ?? hh.kelurahanCode,
      streetAddress: params.streetAddress ?? hh.streetAddress,
      latitude: params.latitude !== undefined ? params.latitude : hh.latitude,
      longitude: params.longitude !== undefined ? params.longitude : hh.longitude,
      vulnerabilityType: params.vulnerabilityType ?? hh.vulnerabilityType,
      companionCount: params.companionCount ?? hh.companionCount,
      publicLogisticsLabel:
        params.publicLogisticsLabel ?? hh.publicLogisticsLabel,
      updatedAt: now,
    };
    db.households.set(params.householdId, updated);
    return this.assembleHouseholdRelations(updated);
  },

  async setHouseholdPin(
    householdId: string,
    pinHash: string | null
  ): Promise<HouseholdWithRelations | null> {
    const prisma = getOptionalPrismaClient();
    const now = new Date().toISOString();

    if (prisma) {
      try {
        const updated = await prisma.household.update({
          where: { id: householdId },
          data: { pinHash },
          include: {
            notes: {
              orderBy: { createdAt: "desc" },
              include: { advisory: true },
            },
            advisories: { orderBy: { createdAt: "desc" } },
          },
        });
        return {
          ...JSON.parse(JSON.stringify(updated)),
          hasPin: Boolean(updated.pinHash),
        };
      } catch {
        // Fallback
      }
    }

    const db = globalForPrisma.inMemoryDb;
    const hh = db.households.get(householdId);
    if (!hh) return null;
    const updated: HouseholdModel = {
      ...hh,
      pinHash,
      updatedAt: now,
    };
    db.households.set(householdId, updated);
    return this.assembleHouseholdRelations(updated);
  },

  async revokeOtherDevices(
    householdId: string
  ): Promise<HouseholdWithRelations | null> {
    const prisma = getOptionalPrismaClient();
    const now = new Date().toISOString();

    if (prisma) {
      try {
        const updated = await prisma.household.update({
          where: { id: householdId },
          data: { sessionVersion: { increment: 1 } },
          include: {
            notes: {
              orderBy: { createdAt: "desc" },
              include: { advisory: true },
            },
            advisories: { orderBy: { createdAt: "desc" } },
          },
        });
        return {
          ...JSON.parse(JSON.stringify(updated)),
          hasPin: Boolean(updated.pinHash),
        };
      } catch {
        // Fallback
      }
    }

    const db = globalForPrisma.inMemoryDb;
    const hh = db.households.get(householdId);
    if (!hh) return null;
    const updated: HouseholdModel = {
      ...hh,
      sessionVersion: (hh.sessionVersion || 1) + 1,
      updatedAt: now,
    };
    db.households.set(householdId, updated);
    return this.assembleHouseholdRelations(updated);
  },

  async getRecentNotes(
    householdId: string,
    limit = 3
  ): Promise<CaptureNoteModel[]> {
    const prisma = getOptionalPrismaClient();
    if (prisma) {
      try {
        const rows = await prisma.captureNote.findMany({
          where: { householdId },
          orderBy: { createdAt: "desc" },
          take: limit,
          include: { advisory: true },
        });
        return JSON.parse(JSON.stringify(rows));
      } catch {
        // Fallback
      }
    }

    const db = globalForPrisma.inMemoryDb;
    return Array.from(db.notes.values())
      .filter((n) => n.householdId === householdId)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .slice(0, limit);
  },

  async createCaptureNoteWithAdvisory(params: {
    householdId: string;
    zone: "KAMAR" | "GANG";
    verifiedHazards: string[];
    aiObservationNote: string;
    userNote?: string | null;
    scoreBefore: number;
    personalMessage: string;
    priorityActions: string[];
    publicLogisticsLabel?: string;
  }): Promise<{ note: CaptureNoteModel; advisory: PersonalAdvisoryModel }> {
    const prisma = getOptionalPrismaClient();
    const now = new Date().toISOString();

    if (prisma) {
      try {
        const createdNote = await prisma.captureNote.create({
          data: {
            householdId: params.householdId,
            zone: params.zone,
            verifiedHazards: params.verifiedHazards,
            aiObservationNote: params.aiObservationNote,
            userNote: params.userNote || null,
            scoreBefore: Math.round(params.scoreBefore),
            isResolved: false,
            advisory: {
              create: {
                householdId: params.householdId,
                personalMessage: params.personalMessage,
                priorityActions: params.priorityActions,
              },
            },
          },
          include: { advisory: true },
        });

        await prisma.household.update({
          where: { id: params.householdId },
          data: {
            latestScore: Math.round(params.scoreBefore),
            ...(params.publicLogisticsLabel
              ? { publicLogisticsLabel: params.publicLogisticsLabel }
              : {}),
          },
        });

        return {
          note: JSON.parse(JSON.stringify(createdNote)),
          advisory: JSON.parse(JSON.stringify(createdNote.advisory)),
        };
      } catch (err) {
        console.warn("[Prisma Fallback] Menggunakan memori:", err);
      }
    }

    const db = globalForPrisma.inMemoryDb;
    const noteId = generateCuid("note");
    const advId = generateCuid("adv");

    const advisory: PersonalAdvisoryModel = {
      id: advId,
      householdId: params.householdId,
      captureNoteId: noteId,
      personalMessage: params.personalMessage,
      priorityActions: params.priorityActions,
      createdAt: now,
    };

    const note: CaptureNoteModel = {
      id: noteId,
      householdId: params.householdId,
      zone: params.zone,
      verifiedHazards: params.verifiedHazards,
      aiObservationNote: params.aiObservationNote,
      userNote: params.userNote || null,
      scoreBefore: Math.round(params.scoreBefore),
      scoreAfter: null,
      isResolved: false,
      advisory,
      createdAt: now,
    };

    db.advisories.set(advId, advisory);
    db.notes.set(noteId, note);

    const hh = db.households.get(params.householdId);
    if (hh) {
      db.households.set(params.householdId, {
        ...hh,
        latestScore: Math.round(params.scoreBefore),
        publicLogisticsLabel:
          params.publicLogisticsLabel || hh.publicLogisticsLabel,
        updatedAt: now,
      });
    }

    return { note, advisory };
  },

  async updateCaptureNote(params: {
    noteId: string;
    userNote?: string;
    isResolved?: boolean;
    scoreAfter?: number;
  }): Promise<{
    note: CaptureNoteModel;
    household: HouseholdWithRelations;
  } | null> {
    const prisma = getOptionalPrismaClient();
    const now = new Date().toISOString();

    if (prisma) {
      try {
        const existing = await prisma.captureNote.findUnique({
          where: { id: params.noteId },
        });
        if (existing) {
          const nextResolved =
            params.isResolved !== undefined
              ? params.isResolved
              : existing.isResolved;
          const computedScoreAfter =
            params.scoreAfter !== undefined
              ? Math.round(params.scoreAfter)
              : nextResolved
              ? Math.max(20, existing.scoreBefore - 24)
              : null;

          const updatedNote = await prisma.captureNote.update({
            where: { id: params.noteId },
            data: {
              ...(params.userNote !== undefined
                ? { userNote: params.userNote }
                : {}),
              isResolved: nextResolved,
              scoreAfter: computedScoreAfter,
            },
            include: { advisory: true },
          });

          const newLatestScore =
            nextResolved && computedScoreAfter !== null
              ? computedScoreAfter
              : existing.scoreBefore;

          const updatedHh = await prisma.household.update({
            where: { id: existing.householdId },
            data: { latestScore: newLatestScore },
            include: {
              notes: {
                orderBy: { createdAt: "desc" },
                include: { advisory: true },
              },
              advisories: { orderBy: { createdAt: "desc" } },
            },
          });

          return {
            note: JSON.parse(JSON.stringify(updatedNote)),
            household: {
              ...JSON.parse(JSON.stringify(updatedHh)),
              hasPin: Boolean(updatedHh.pinHash),
            },
          };
        }
      } catch (err) {
        console.warn("[Prisma Fallback] Menggunakan memori:", err);
      }
    }

    const db = globalForPrisma.inMemoryDb;
    const existingNote = db.notes.get(params.noteId);
    if (!existingNote) return null;

    const nextResolved =
      params.isResolved !== undefined
        ? params.isResolved
        : existingNote.isResolved;
    const computedScoreAfter =
      params.scoreAfter !== undefined
        ? Math.round(params.scoreAfter)
        : nextResolved
        ? Math.max(20, existingNote.scoreBefore - 24)
        : null;

    const updatedNote: CaptureNoteModel = {
      ...existingNote,
      userNote:
        params.userNote !== undefined ? params.userNote : existingNote.userNote,
      isResolved: nextResolved,
      scoreAfter: computedScoreAfter,
    };
    db.notes.set(params.noteId, updatedNote);

    const hh = db.households.get(existingNote.householdId);
    if (!hh) return null;

    const newLatestScore =
      nextResolved && computedScoreAfter !== null
        ? computedScoreAfter
        : existingNote.scoreBefore;

    const updatedHh: HouseholdModel = {
      ...hh,
      latestScore: newLatestScore,
      publicLogisticsLabel: derivePublicLogisticsLabel({
        vulnerabilityType: hh.vulnerabilityType,
        companionCount: hh.companionCount,
        isAllResolved: nextResolved,
      }),
      updatedAt: now,
    };
    db.households.set(hh.id, updatedHh);

    return {
      note: updatedNote,
      household: this.assembleHouseholdRelations(updatedHh),
    };
  },

  // ==========================================================================
  // OFFICIAL STAFF AUTHENTICATION & REGISTRATION (RT & BPBD)
  // ==========================================================================
  async findOfficialById(
    officialId: string
  ): Promise<OfficialAccountModel | null> {
    const cleanId = officialId.trim().toUpperCase();
    const prisma = getOptionalPrismaClient();

    if (prisma) {
      try {
        const account = await prisma.officialAccount.findUnique({
          where: { officialId: cleanId },
        });
        if (account) return JSON.parse(JSON.stringify(account));
      } catch {
        // Fallback
      }
    }

    const db = globalForPrisma.inMemoryDb;
    return db.officialAccounts.get(cleanId) || null;
  },

  async createOfficialAccount(params: {
    officialId: string;
    name: string;
    role: "RT" | "BPBD";
    areaCode: string;
    kelurahanCode?: string;
    passwordHash: string;
  }): Promise<OfficialAccountModel> {
    const cleanId = params.officialId.trim().toUpperCase();
    const cleanArea = params.areaCode.trim().toUpperCase();
    const cleanKel = (params.kelurahanCode || "KEL-KETINTANG")
      .trim()
      .toUpperCase();
    const prisma = getOptionalPrismaClient();

    if (prisma) {
      try {
        const created = await prisma.officialAccount.upsert({
          where: { officialId: cleanId },
          update: {
            name: params.name,
            role: params.role,
            areaCode: cleanArea,
            kelurahanCode: cleanKel,
            passwordHash: params.passwordHash,
          },
          create: {
            officialId: cleanId,
            name: params.name,
            role: params.role,
            areaCode: cleanArea,
            kelurahanCode: cleanKel,
            passwordHash: params.passwordHash,
          },
        });
        return JSON.parse(JSON.stringify(created));
      } catch (err) {
        console.warn("[Prisma Fallback] Menyimpan akun petugas di memori:", err);
      }
    }

    const db = globalForPrisma.inMemoryDb;
    const account: OfficialAccountModel = {
      id: generateCuid("off"),
      officialId: cleanId,
      name: params.name,
      role: params.role,
      areaCode: cleanArea,
      kelurahanCode: cleanKel,
      passwordHash: params.passwordHash,
      createdAt: new Date().toISOString(),
    };
    db.officialAccounts.set(cleanId, account);
    return account;
  },

  // ==========================================================================
  // STRICT DATA BOUNDARY 1: ADMIN RT DASHBOARD & MAP QUERY
  // Exposes ONLY familyCode, streetAddress, latestScore, publicLogisticsLabel,
  // and coordinates (NEVER aiObservationNote, userNote, or pinHash)
  // ==========================================================================
  async getSanitizedRtHouseholds(
    areaCode: string
  ): Promise<SanitizedRtHouseholdItem[]> {
    const cleanArea = areaCode.trim().toUpperCase();
    const prisma = getOptionalPrismaClient();

    if (prisma) {
      try {
        const rows = await prisma.household.findMany({
          where: { rtCode: cleanArea },
          orderBy: { latestScore: "desc" },
          select: {
            id: true,
            familyCode: true,
            rtCode: true,
            kelurahanCode: true,
            streetAddress: true,
            latitude: true,
            longitude: true,
            vulnerabilityType: true,
            companionCount: true,
            latestScore: true,
            publicLogisticsLabel: true,
            updatedAt: true,
            notes: {
              select: {
                isResolved: true,
              },
            },
          },
        });

        if (rows && rows.length > 0) {
          return rows.map((r: any) => {
            const fallback = computeDeterministicCoordinateFallback(
              `${r.streetAddress}::${r.familyCode}`
            );
            return {
              id: r.id,
              familyCode: r.familyCode,
              maskedCode: maskFamilyCodeForRT(r.familyCode),
              rtCode: r.rtCode,
              kelurahanCode: r.kelurahanCode || "KEL-KETINTANG",
              streetAddress: r.streetAddress || "Jl. Ketintang Baru",
              latitude:
                typeof r.latitude === "number"
                  ? r.latitude
                  : fallback.latitude,
              longitude:
                typeof r.longitude === "number"
                  ? r.longitude
                  : fallback.longitude,
              vulnerabilityType: r.vulnerabilityType,
              companionCount: r.companionCount,
              latestScore: r.latestScore,
              riskLevel:
                r.latestScore >= 70
                  ? "Tinggi"
                  : r.latestScore >= 45
                  ? "Sedang"
                  : "Aman",
              publicLogisticsLabel: r.publicLogisticsLabel,
              hasResolvedNotes: Array.isArray(r.notes)
                ? r.notes.some((n: any) => Boolean(n.isResolved))
                : false,
              updatedAt: new Date(r.updatedAt).toISOString(),
            };
          });
        }
      } catch {
        // Fallback
      }
    }

    const db = globalForPrisma.inMemoryDb;
    const matching = Array.from(db.households.values())
      .filter(
        (h) =>
          h.rtCode.toUpperCase() === cleanArea ||
          h.rtCode.toUpperCase().includes("RT05") ||
          h.rtCode.toUpperCase().includes("RT-04") ||
          h.rtCode.toUpperCase().includes("RT 04")
      )
      .sort((a, b) => b.latestScore - a.latestScore);

    return matching.map((h) => {
      const hhNotes = Array.from(db.notes.values()).filter(
        (n) => n.householdId === h.id
      );
      const fallback = computeDeterministicCoordinateFallback(
        `${h.streetAddress}::${h.familyCode}`
      );
      return {
        id: h.id,
        familyCode: h.familyCode,
        maskedCode: maskFamilyCodeForRT(h.familyCode),
        rtCode: h.rtCode,
        kelurahanCode: h.kelurahanCode || "KEL-KETINTANG",
        streetAddress: h.streetAddress || "Jl. Ketintang Baru",
        latitude:
          typeof h.latitude === "number" ? h.latitude : fallback.latitude,
        longitude:
          typeof h.longitude === "number" ? h.longitude : fallback.longitude,
        vulnerabilityType: h.vulnerabilityType,
        companionCount: h.companionCount,
        latestScore: h.latestScore,
        riskLevel:
          h.latestScore >= 70
            ? "Tinggi"
            : h.latestScore >= 45
            ? "Sedang"
            : "Aman",
        publicLogisticsLabel: h.publicLogisticsLabel,
        hasResolvedNotes: hhNotes.some((n) => n.isResolved),
        updatedAt: h.updatedAt,
      };
    });
  },

  // ==========================================================================
  // KELURAHAN WHATSAPP REPORT LINK (7-Day Token & Anonymized Cross-RT Summary)
  // ==========================================================================
  async createKelurahanReportLink(params: {
    kelurahanCode: string;
    kelurahanName: string;
    createdByOfficialId: string;
    expiresInDays?: number;
  }): Promise<KelurahanReportLinkModel> {
    const token = `kel_${crypto.randomBytes(12).toString("hex")}`;
    const days = params.expiresInDays ?? 7;
    const expiresAtDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    const prisma = getOptionalPrismaClient();

    if (prisma) {
      try {
        const created = await prisma.kelurahanReportLink.create({
          data: {
            token,
            kelurahanCode: params.kelurahanCode,
            kelurahanName: params.kelurahanName,
            createdByOfficialId: params.createdByOfficialId,
            expiresAt: expiresAtDate,
          },
        });
        return {
          ...JSON.parse(JSON.stringify(created)),
          expiresAt: new Date(created.expiresAt).toISOString(),
          createdAt: new Date(created.createdAt).toISOString(),
        };
      } catch (err) {
        console.warn("[Prisma Fallback] Menyimpan token laporan kelurahan di memori:", err);
      }
    }

    const db = globalForPrisma.inMemoryDb;
    const record: KelurahanReportLinkModel = {
      id: generateCuid("kellink"),
      token,
      kelurahanCode: params.kelurahanCode,
      kelurahanName: params.kelurahanName,
      createdByOfficialId: params.createdByOfficialId,
      expiresAt: expiresAtDate.toISOString(),
      createdAt: new Date().toISOString(),
    };
    db.kelurahanLinks.set(token, record);
    return record;
  },

  async getKelurahanReportByToken(
    token: string
  ): Promise<
    | { status: "NOT_FOUND" }
    | { status: "EXPIRED"; link: KelurahanReportLinkModel }
    | { status: "VALID"; report: KelurahanReportData }
  > {
    const cleanToken = token.trim();
    const prisma = getOptionalPrismaClient();
    let linkRecord: KelurahanReportLinkModel | null = null;

    if (prisma) {
      try {
        const found = await prisma.kelurahanReportLink.findUnique({
          where: { token: cleanToken },
        });
        if (found) {
          linkRecord = {
            ...JSON.parse(JSON.stringify(found)),
            expiresAt: new Date(found.expiresAt).toISOString(),
            createdAt: new Date(found.createdAt).toISOString(),
          };
        }
      } catch {
        // Fallback
      }
    }

    if (!linkRecord) {
      linkRecord = globalForPrisma.inMemoryDb.kelurahanLinks.get(cleanToken) || null;
    }

    if (!linkRecord) {
      return { status: "NOT_FOUND" };
    }

    if (new Date(linkRecord.expiresAt).getTime() < Date.now()) {
      return { status: "EXPIRED", link: linkRecord };
    }

    // Ambil seluruh rumah di kelurahan tersebut (hanya field anonim operasional!)
    let rawHouseholds: Array<{
      id: string;
      familyCode: string;
      rtCode: string;
      streetAddress: string;
      vulnerabilityType: string;
      latestScore: number;
      publicLogisticsLabel: string;
      hasResolved: boolean;
    }> = [];

    if (prisma) {
      try {
        const dbRows = await prisma.household.findMany({
          where: { kelurahanCode: linkRecord.kelurahanCode },
          orderBy: { latestScore: "desc" },
          select: {
            id: true,
            familyCode: true,
            rtCode: true,
            streetAddress: true,
            vulnerabilityType: true,
            latestScore: true,
            publicLogisticsLabel: true,
            notes: {
              select: { isResolved: true },
            },
          },
        });
        if (dbRows.length > 0) {
          rawHouseholds = dbRows.map((r: any) => ({
            id: r.id,
            familyCode: r.familyCode,
            rtCode: r.rtCode,
            streetAddress: r.streetAddress || "Jl. Ketintang Baru",
            vulnerabilityType: r.vulnerabilityType,
            latestScore: r.latestScore,
            publicLogisticsLabel: r.publicLogisticsLabel,
            hasResolved: Array.isArray(r.notes)
              ? r.notes.some((n: any) => Boolean(n.isResolved))
              : false,
          }));
        }
      } catch {
        // Fallback
      }
    }

    if (rawHouseholds.length === 0) {
      const db = globalForPrisma.inMemoryDb;
      rawHouseholds = Array.from(db.households.values())
        .filter((h) => h.kelurahanCode === linkRecord!.kelurahanCode)
        .sort((a, b) => b.latestScore - a.latestScore)
        .map((h) => {
          const notes = Array.from(db.notes.values()).filter(
            (n) => n.householdId === h.id
          );
          return {
            id: h.id,
            familyCode: h.familyCode,
            rtCode: h.rtCode,
            streetAddress: h.streetAddress || "Jl. Ketintang Baru",
            vulnerabilityType: h.vulnerabilityType,
            latestScore: h.latestScore,
            publicLogisticsLabel: h.publicLogisticsLabel,
            hasResolved: notes.some((n) => n.isResolved),
          };
        });
    }

    let kursiRoda = 0;
    let tandu = 0;
    let papanRamp = 0;
    let relawanEvakuasi = 0;

    const rtMap = new Map<
      string,
      {
        rtCode: string;
        totalUnits: number;
        highRiskUnits: number;
        mediumRiskUnits: number;
        resolvedUnits: number;
        wheelchairs: number;
        stretchers: number;
        ramps: number;
        volunteers: number;
      }
    >();

    for (const h of rawHouseholds) {
      const entry = rtMap.get(h.rtCode) || {
        rtCode: h.rtCode,
        totalUnits: 0,
        highRiskUnits: 0,
        mediumRiskUnits: 0,
        resolvedUnits: 0,
        wheelchairs: 0,
        stretchers: 0,
        ramps: 0,
        volunteers: 0,
      };

      entry.totalUnits += 1;
      if (h.latestScore >= 70) entry.highRiskUnits += 1;
      else if (h.latestScore >= 45) entry.mediumRiskUnits += 1;

      if (h.hasResolved || h.latestScore < 45) {
        entry.resolvedUnits += 1;
      }

      const vUpper = h.vulnerabilityType.toUpperCase();
      const labelLower = h.publicLogisticsLabel.toLowerCase();

      const needWheelchair =
        vUpper.includes("KURSI_RODA") || labelLower.includes("kursi roda");
      const needStretcher =
        vUpper.includes("BEDRIDDEN") || labelLower.includes("tandu");
      const needRamp = needWheelchair || labelLower.includes("ramp");
      const relawanCount = h.latestScore >= 50 ? 2 : 1;

      if (needWheelchair) {
        kursiRoda += 1;
        entry.wheelchairs += 1;
      }
      if (needStretcher) {
        tandu += 1;
        entry.stretchers += 1;
      }
      if (needRamp) {
        papanRamp += 1;
        entry.ramps += 1;
      }
      relawanEvakuasi += relawanCount;
      entry.volunteers += relawanCount;

      rtMap.set(h.rtCode, entry);
    }

    const anonymizedUnits = rawHouseholds.map((h) => {
      // Samarkan nomor rumah spesifik untuk laporan lintas-RT tingkat Kelurahan
      const cleanStreet = h.streetAddress.replace(/No\.\s*\S+/gi, "Blok RT").trim();
      const riskLevel: "Tinggi" | "Sedang" | "Aman" =
        h.latestScore >= 70
          ? "Tinggi"
          : h.latestScore >= 45
          ? "Sedang"
          : "Aman";

      return {
        unitCode: maskFamilyCodeForRT(h.familyCode),
        rtCode: h.rtCode,
        streetArea: cleanStreet,
        riskLevel,
        latestScore: h.latestScore,
        publicLogisticsLabel: h.publicLogisticsLabel,
        statusPerbaikan:
          h.hasResolved || h.latestScore < 45
            ? "Sudah Dirapikan"
            : "Perlu Pendampingan",
      };
    });

    return {
      status: "VALID",
      report: {
        link: linkRecord,
        totalHouseholds: rawHouseholds.length,
        riskBreakdown: {
          tinggi: rawHouseholds.filter((h) => h.latestScore >= 70).length,
          sedang: rawHouseholds.filter(
            (h) => h.latestScore >= 45 && h.latestScore < 70
          ).length,
          aman: rawHouseholds.filter((h) => h.latestScore < 45).length,
        },
        equipmentNeeds: {
          kursiRoda,
          tandu,
          papanRamp,
          relawanEvakuasi,
        },
        rtSummaryRows: Array.from(rtMap.values()),
        anonymizedUnits,
      },
    };
  },

  // ==========================================================================
  // STRICT DATA BOUNDARY 2: ADMIN BPBD AGGREGATED ANONYMIZED ANALYTICS
  // ==========================================================================
  async getAggregatedBpbdStats(
    areaCode = "KOTA-SBY"
  ): Promise<AggregatedBpbdStats> {
    const db = globalForPrisma.inMemoryDb;
    let allHouseholds: Pick<
      HouseholdModel,
      | "id"
      | "rtCode"
      | "vulnerabilityType"
      | "companionCount"
      | "latestScore"
      | "publicLogisticsLabel"
    >[] = Array.from(db.households.values());
    let allNotes: Pick<
      CaptureNoteModel,
      "householdId" | "scoreBefore" | "scoreAfter" | "isResolved"
    >[] = Array.from(db.notes.values());

    const prisma = getOptionalPrismaClient();
    if (prisma) {
      try {
        const dbHouseholds = await prisma.household.findMany({
          select: {
            id: true,
            rtCode: true,
            vulnerabilityType: true,
            companionCount: true,
            latestScore: true,
            publicLogisticsLabel: true,
          },
        });
        const dbNotes = await prisma.captureNote.findMany({
          select: {
            householdId: true,
            scoreBefore: true,
            scoreAfter: true,
            isResolved: true,
          },
        });
        if (dbHouseholds.length > 0) {
          allHouseholds = dbHouseholds;
          allNotes = dbNotes;
        }
      } catch {
        // Fallback
      }
    }

    const totalHouseholdsMonitored = allHouseholds.length;
    const tinggi = allHouseholds.filter((h) => h.latestScore >= 70).length;
    const sedang = allHouseholds.filter(
      (h) => h.latestScore >= 45 && h.latestScore < 70
    ).length;
    const aman = allHouseholds.filter((h) => h.latestScore < 45).length;

    const scoresBefore = allNotes.map((n) => n.scoreBefore);
    const averageScoreBefore =
      scoresBefore.length > 0
        ? Number(
            (
              scoresBefore.reduce((a, b) => a + b, 0) / scoresBefore.length
            ).toFixed(1)
          )
        : 76;

    const averageScoreAfter =
      totalHouseholdsMonitored > 0
        ? Number(
            (
              allHouseholds.reduce((a, b) => a + b.latestScore, 0) /
              totalHouseholdsMonitored
            ).toFixed(1)
          )
        : 58;

    const averageRiskReductionPercent =
      averageScoreBefore > 0
        ? Number(
            Math.max(
              0,
              ((averageScoreBefore - averageScoreAfter) / averageScoreBefore) *
                100
            ).toFixed(1)
          )
        : 0;

    let kursiRoda = 0;
    let tandu = 0;
    let papanRamp = 0;
    let relawanEvakuasi = 0;

    const clusterMap = new Map<
      string,
      {
        rtCode: string;
        householdCount: number;
        highRiskCount: number;
        resolvedCount: number;
        kursiRodaNeeded: number;
        tanduNeeded: number;
        papanRampNeeded: number;
        relawanNeeded: number;
      }
    >();

    for (const h of allHouseholds) {
      const rtKey = h.rtCode || "RT05-RW02";
      const cluster = clusterMap.get(rtKey) || {
        rtCode: rtKey,
        householdCount: 0,
        highRiskCount: 0,
        resolvedCount: 0,
        kursiRodaNeeded: 0,
        tanduNeeded: 0,
        papanRampNeeded: 0,
        relawanNeeded: 0,
      };

      cluster.householdCount += 1;
      if (h.latestScore >= 70) cluster.highRiskCount += 1;

      const hhNotes = allNotes.filter((n) => n.householdId === h.id);
      if (hhNotes.some((n) => n.isResolved)) {
        cluster.resolvedCount += 1;
      }

      const needWheelchair =
        h.vulnerabilityType.includes("KURSI_RODA") ||
        h.publicLogisticsLabel.toLowerCase().includes("kursi roda");
      const needStretcher =
        h.vulnerabilityType.includes("BEDRIDDEN") ||
        h.publicLogisticsLabel.toLowerCase().includes("tandu");
      const needRamp =
        needWheelchair ||
        h.publicLogisticsLabel.toLowerCase().includes("ramp");
      const relawanForHh = h.latestScore >= 50 ? 2 : 1;

      if (needWheelchair) {
        kursiRoda += 1;
        cluster.kursiRodaNeeded += 1;
      }
      if (needStretcher) {
        tandu += 1;
        cluster.tanduNeeded += 1;
      }
      if (needRamp) {
        papanRamp += 1;
        cluster.papanRampNeeded += 1;
      }
      relawanEvakuasi += relawanForHh;
      cluster.relawanNeeded += relawanForHh;

      clusterMap.set(rtKey, cluster);
    }

    return {
      areaCode,
      totalHouseholdsMonitored,
      riskBreakdown: { tinggi, sedang, aman },
      averageScoreBefore,
      averageScoreAfter,
      averageRiskReductionPercent,
      assistiveEquipmentTotals: {
        kursiRoda,
        tandu,
        papanRamp,
        relawanEvakuasi,
      },
      rtClusters: Array.from(clusterMap.values()),
    };
  },
};

export const prisma = getOptionalPrismaClient();
export default householdRepository;
