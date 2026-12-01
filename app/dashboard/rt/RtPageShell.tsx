// app/dashboard/rt/RtPageShell.tsx
import React, { Suspense } from "react";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import {
  STAFF_COOKIE_NAME,
  StaffSessionPayload,
  verifyToken,
} from "@/lib/auth-security";
import { householdRepository } from "@/lib/prisma";
import {
  DashboardShellSkeleton,
  type DashboardSkeletonVariant,
} from "@/components/ui/PageSkeletons";
import { RtDashboardClient, type RtSection } from "./RtDashboardClient";

async function RtDashboardContent({ section }: { section: RtSection }) {
  await connection();
  const cookieStore = await cookies();
  const token = cookieStore.get(STAFF_COOKIE_NAME)?.value;
  const session = verifyToken<StaffSessionPayload>(token);

  if (!session) {
    redirect("/login");
  }

  if (session.role !== "RT") {
    redirect("/dashboard/bpbd");
  }

  const initialHouseholds = await householdRepository.getSanitizedRtHouseholds(
    session.areaCode
  );

  return (
    <RtDashboardClient
      section={section}
      official={session}
      initialHouseholds={initialHouseholds}
    />
  );
}

const RT_SKELETON_MAP: Record<RtSection, DashboardSkeletonVariant> = {
  overview: "overview",
  peta: "map",
  prioritas: "list",
  laporan: "form",
};

export function RtPageShell({ section }: { section: RtSection }) {
  return (
    <Suspense
      fallback={
        <DashboardShellSkeleton
          title="Memuat Dashboard Pengurus RT..."
          variant={RT_SKELETON_MAP[section]}
          navCount={4}
        />
      }
    >
      <RtDashboardContent section={section} />
    </Suspense>
  );
}
