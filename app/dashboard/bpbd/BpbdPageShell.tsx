// app/dashboard/bpbd/BpbdPageShell.tsx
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
import { BpbdDashboardClient, type BpbdSection } from "./BpbdDashboardClient";

async function BpbdDashboardContent({ section }: { section: BpbdSection }) {
  await connection();
  const cookieStore = await cookies();
  const token = cookieStore.get(STAFF_COOKIE_NAME)?.value;
  const session = verifyToken<StaffSessionPayload>(token);

  if (!session) {
    redirect("/login");
  }

  if (session.role !== "BPBD") {
    redirect("/dashboard/rt");
  }

  const stats = await householdRepository.getAggregatedBpbdStats(
    session.areaCode
  );

  return (
    <BpbdDashboardClient
      section={section}
      official={session}
      stats={stats}
    />
  );
}

const BPBD_SKELETON_MAP: Record<BpbdSection, DashboardSkeletonVariant> = {
  overview: "overview",
  analitik: "analytics",
  klaster: "list",
};

export function BpbdPageShell({ section }: { section: BpbdSection }) {
  return (
    <Suspense
      fallback={
        <DashboardShellSkeleton
          title="Memuat Dashboard Wilayah BPBD..."
          variant={BPBD_SKELETON_MAP[section]}
          navCount={3}
        />
      }
    >
      <BpbdDashboardContent section={section} />
    </Suspense>
  );
}
