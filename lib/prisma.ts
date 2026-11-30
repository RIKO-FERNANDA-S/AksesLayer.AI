// lib/prisma.ts
// Prisma Client Singleton with Graceful In-Memory Fallback when DATABASE_URL is unreachable

export interface HouseholdModel {
  id: string;
  familyCode: string;
  rtCode: string;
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

export interface HouseholdWithRelations extends HouseholdModel {
  notes: CaptureNoteModel[];
  advisories: PersonalAdvisoryModel[];
}

interface InMemoryDatabase {
  households: Map<string, HouseholdModel>;
  notes: Map<string, CaptureNoteModel>;
  advisories: Map<string, PersonalAdvisoryModel>;
}

const globalForPrisma = globalThis as unknown as {
  prismaClient: any | null;
  inMemoryDb: InMemoryDatabase;
};

if (!globalForPrisma.inMemoryDb) {
  const initialHouseholdId = "hh_default_kwl482";
  const initialNoteId = "note_default_1";
  const initialAdvId = "adv_default_1";
  const nowIso = new Date().toISOString();

  const seedHousehold: HouseholdModel = {
    id: initialHouseholdId,
    familyCode: "KWL-482",
    rtCode: "RT-04",
    vulnerabilityType: "KURSI_RODA",
    companionCount: 1,
    latestScore: 76,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const seedAdvisory: PersonalAdvisoryModel = {
    id: initialAdvId,
    householdId: initialHouseholdId,
    captureNoteId: initialNoteId,
    personalMessage:
      "Keluarga Bapak/Ibu sudah sangat baik menyiapkan 1 pendamping di rumah. Fokus utama saat ini adalah memastikan jalur kursi roda dari samping tempat tidur ke pintu teras bebas dari lemari yang belum dipaku dan undakan tanpa papan miring.",
    priorityActions: [
      "Pasang siku besi L-bracket pada lemari pakaian tinggi di samping kasur agar tidak roboh saat guncangan gempa.",
      "Siapkan papan miring (ramp kayu/besi) di undakan teras depan agar kursi roda bisa langsung didorong keluar.",
      "Simpan Tas Siaga berisi obat rutin 7 hari dan senter tepat di dekat pintu keluar utama.",
    ],
    createdAt: nowIso,
  };

  const seedNote: CaptureNoteModel = {
    id: initialNoteId,
    householdId: initialHouseholdId,
    zone: "KAMAR",
    verifiedHazards: ["HAZ_IN_WARDROBE_UNANCHORED", "HAZ_OUT_STEP_NO_RAMP"],
    aiObservationNote:
      "Lemari pakaian tinggi di dekat tempat tidur belum memiliki pengait dinding, dan pintu teras memiliki undakan tanpa papan miring.",
    userNote: "Kursi roda lipat disimpan di sebelah pintu kamar depan.",
    scoreBefore: 76,
    scoreAfter: null,
    isResolved: false,
    advisory: seedAdvisory,
    createdAt: nowIso,
  };

  globalForPrisma.inMemoryDb = {
    households: new Map([[initialHouseholdId, seedHousehold]]),
    notes: new Map([[initialNoteId, seedNote]]),
    advisories: new Map([[initialAdvId, seedAdvisory]]),
  };
}

/**
 * Mencoba memuat @prisma/client secara dinamis jika tersedia dan DATABASE_URL terkonfigurasi.
 */
function getOptionalPrismaClient(): any | null {
  if (!process.env.DATABASE_URL) return null;
  if (globalForPrisma.prismaClient !== undefined) {
    return globalForPrisma.prismaClient;
  }
  try {
    // Dynamic require agar tidak gagal build jika prisma generate belum dijalankan di lingkungan sandbox tanpa DB
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PrismaClient } = require("@prisma/client");
    globalForPrisma.prismaClient = new PrismaClient();
    return globalForPrisma.prismaClient;
  } catch {
    globalForPrisma.prismaClient = null;
    return null;
  }
}

function generateCuid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function generateFamilyCode(): string {
  const digits = Math.floor(100 + Math.random() * 900);
  return `KWL-${digits}`;
}

/**
 * Helper Repository yang secara otomatis menggunakan PostgreSQL via Prisma jika DATABASE_URL aktif,
 * dan otomatis fallback ke In-Memory Store jika DATABASE_URL tidak terjangkau.
 */
export const householdRepository = {
  async findOrCreateHousehold(params: {
    familyCode?: string;
    householdId?: string;
    rtCode?: string;
    vulnerabilityType?: string;
    companionCount?: number;
    latestScore?: number;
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
          if (
            params.vulnerabilityType !== undefined ||
            params.companionCount !== undefined ||
            params.latestScore !== undefined
          ) {
            existing = await prisma.household.update({
              where: { id: existing.id },
              data: {
                ...(params.vulnerabilityType ? { vulnerabilityType: params.vulnerabilityType } : {}),
                ...(params.companionCount !== undefined ? { companionCount: params.companionCount } : {}),
                ...(params.latestScore !== undefined ? { latestScore: params.latestScore } : {}),
                ...(params.rtCode ? { rtCode: params.rtCode } : {}),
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
          return JSON.parse(JSON.stringify(existing));
        }

        const created = await prisma.household.create({
          data: {
            familyCode: normalizedCode || generateFamilyCode(),
            rtCode: params.rtCode || "RT-04",
            vulnerabilityType: params.vulnerabilityType || "KURSI_RODA",
            companionCount: params.companionCount ?? 1,
            latestScore: params.latestScore ?? 0,
          },
          include: {
            notes: { include: { advisory: true } },
            advisories: true,
          },
        });
        return JSON.parse(JSON.stringify(created));
      } catch (err) {
        console.warn("[Prisma Fallback] Koneksi PostgreSQL belum terjangkau, beralih ke penyimpanan memori:", err);
      }
    }

    // Fallback In-Memory Store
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
      let code = normalizedCode || generateFamilyCode();
      while (
        Array.from(db.households.values()).some((h) => h.familyCode === code)
      ) {
        code = generateFamilyCode();
      }
      target = {
        id: newId,
        familyCode: code,
        rtCode: params.rtCode || "RT-04",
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
        rtCode: params.rtCode ?? target.rtCode,
        vulnerabilityType: params.vulnerabilityType ?? target.vulnerabilityType,
        companionCount: params.companionCount ?? target.companionCount,
        latestScore: params.latestScore ?? target.latestScore,
        updatedAt: now,
      };
      db.households.set(target.id, target);
    }

    return this.assembleHouseholdRelations(target);
  },

  assembleHouseholdRelations(household: HouseholdModel): HouseholdWithRelations {
    const db = globalForPrisma.inMemoryDb;
    const notes = Array.from(db.notes.values())
      .filter((n) => n.householdId === household.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((n) => {
        const adv = Array.from(db.advisories.values()).find(
          (a) => a.captureNoteId === n.id
        );
        return { ...n, advisory: adv || n.advisory || null };
      });

    const advisories = Array.from(db.advisories.values())
      .filter((a) => a.householdId === household.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return {
      ...household,
      notes,
      advisories,
    };
  },

  async getRecentNotes(householdId: string, limit = 3): Promise<CaptureNoteModel[]> {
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
        // Fallback to in-memory
      }
    }

    const db = globalForPrisma.inMemoryDb;
    return Array.from(db.notes.values())
      .filter((n) => n.householdId === householdId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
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
          data: { latestScore: Math.round(params.scoreBefore) },
        });

        return {
          note: JSON.parse(JSON.stringify(createdNote)),
          advisory: JSON.parse(JSON.stringify(createdNote.advisory)),
        };
      } catch (err) {
        console.warn("[Prisma Fallback] Gagal menyimpan CaptureNote ke PostgreSQL, menggunakan memori:", err);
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
  }): Promise<{ note: CaptureNoteModel; household: HouseholdWithRelations } | null> {
    const prisma = getOptionalPrismaClient();
    const now = new Date().toISOString();

    if (prisma) {
      try {
        const existing = await prisma.captureNote.findUnique({
          where: { id: params.noteId },
        });
        if (existing) {
          const nextResolved =
            params.isResolved !== undefined ? params.isResolved : existing.isResolved;
          const computedScoreAfter =
            params.scoreAfter !== undefined
              ? Math.round(params.scoreAfter)
              : nextResolved
              ? Math.max(20, existing.scoreBefore - 24)
              : null;

          const updatedNote = await prisma.captureNote.update({
            where: { id: params.noteId },
            data: {
              ...(params.userNote !== undefined ? { userNote: params.userNote } : {}),
              isResolved: nextResolved,
              scoreAfter: computedScoreAfter,
            },
            include: { advisory: true },
          });

          const newLatestScore = nextResolved && computedScoreAfter !== null
            ? computedScoreAfter
            : existing.scoreBefore;

          const updatedHh = await prisma.household.update({
            where: { id: existing.householdId },
            data: { latestScore: newLatestScore },
            include: {
              notes: { orderBy: { createdAt: "desc" }, include: { advisory: true } },
              advisories: { orderBy: { createdAt: "desc" } },
            },
          });

          return {
            note: JSON.parse(JSON.stringify(updatedNote)),
            household: JSON.parse(JSON.stringify(updatedHh)),
          };
        }
      } catch (err) {
        console.warn("[Prisma Fallback] Gagal update CaptureNote di PostgreSQL, menggunakan memori:", err);
      }
    }

    const db = globalForPrisma.inMemoryDb;
    const existingNote = db.notes.get(params.noteId);
    if (!existingNote) return null;

    const nextResolved =
      params.isResolved !== undefined ? params.isResolved : existingNote.isResolved;
    const computedScoreAfter =
      params.scoreAfter !== undefined
        ? Math.round(params.scoreAfter)
        : nextResolved
        ? Math.max(20, existingNote.scoreBefore - 24)
        : null;

    const updatedNote: CaptureNoteModel = {
      ...existingNote,
      userNote: params.userNote !== undefined ? params.userNote : existingNote.userNote,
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
      updatedAt: now,
    };
    db.households.set(hh.id, updatedHh);

    return {
      note: updatedNote,
      household: this.assembleHouseholdRelations(updatedHh),
    };
  },
};

export const prisma = getOptionalPrismaClient();
export default householdRepository;
