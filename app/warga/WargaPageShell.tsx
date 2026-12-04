// app/warga/WargaPageShell.tsx
import React, { Suspense } from "react";
import { cookies } from "next/headers";
import { connection } from "next/server";
import {
  DEVICE_COOKIE_NAME,
  DeviceSessionPayload,
  verifyToken,
} from "@/lib/auth-security";
import { householdRepository } from "@/lib/prisma";
import {
  DashboardShellSkeleton,
  type DashboardSkeletonVariant,
} from "@/components/ui/PageSkeletons";
import {
  WargaHomeClient,
  type WargaAdvisory,
  type WargaCaptureNote,
  type WargaHousehold,
  type WargaSection,
} from "./WargaHomeClient";

async function WargaSessionContent({ section }: { section: WargaSection }) {
  await connection();
  const cookieStore = await cookies();
  const token = cookieStore.get(DEVICE_COOKIE_NAME)?.value;
  const session = verifyToken<DeviceSessionPayload>(token);

  let initialHousehold: WargaHousehold | null = null;
  let initialNotes: WargaCaptureNote[] = [];
  let initialAdvisory: WargaAdvisory | null = null;

  if (session?.householdId) {
    const record = await householdRepository.findOrCreateHousehold({
      householdId: session.householdId,
      familyCode: session.familyCode,
    });

    initialHousehold = {
      id: record.id,
      familyCode: record.familyCode,
      familyName: record.familyName ?? undefined,
      rtCode: record.rtCode,
      kelurahanCode: record.kelurahanCode,
      streetAddress: record.streetAddress,
      vulnerabilityType: record.vulnerabilityType,
      companionCount: record.companionCount,
      latestScore: record.latestScore,
      publicLogisticsLabel: record.publicLogisticsLabel,
      hasPin: Boolean(record.pinHash),
    };

    initialNotes = (record.notes || []).map((n) => ({
      id: n.id,
      zone: n.zone,
      verifiedHazards: n.verifiedHazards || [],
      aiObservationNote: n.aiObservationNote,
      userNote: n.userNote ?? null,
      scoreBefore: n.scoreBefore,
      scoreAfter: n.scoreAfter ?? null,
      isResolved: n.isResolved,
      createdAt:
        typeof n.createdAt === "string"
          ? n.createdAt
          : new Date(n.createdAt).toISOString(),
    }));

    const adv = record.advisories?.[0] || record.notes?.[0]?.advisory || null;
    if (adv) {
      initialAdvisory = {
        id: adv.id,
        personalMessage: adv.personalMessage,
        priorityActions: adv.priorityActions || [],
        createdAt:
          typeof adv.createdAt === "string"
            ? adv.createdAt
            : new Date(adv.createdAt).toISOString(),
      };
    }
  }

  return (
    <WargaHomeClient
      section={section}
      initialHousehold={initialHousehold}
      initialNotes={initialNotes}
      initialAdvisory={initialAdvisory}
    />
  );
}

const WARGA_SKELETON_MAP: Record<WargaSection, DashboardSkeletonVariant> = {
  overview: "overview",
  "cek-foto": "form",
  panduan: "list",
  catatan: "form",
  riwayat: "list",
  pengaturan: "form",
};

export function WargaPageShell({ section }: { section: WargaSection }) {
  return (
    <Suspense
      fallback={
        <DashboardShellSkeleton
          title="Memuat Dashboard Warga SIKAWAL..."
          variant={WARGA_SKELETON_MAP[section]}
          navCount={6}
        />
      }
    >
      <WargaSessionContent section={section} />
    </Suspense>
  );
}
