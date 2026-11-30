// app/dashboard/bpbd/page.tsx
import React, { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  STAFF_COOKIE_NAME,
  StaffSessionPayload,
  verifyToken,
} from "@/lib/auth-security";
import { householdRepository } from "@/lib/prisma";
import { AccessibleSuspenseFallback } from "@/components/ui/AccessibleSuspenseFallback";
import { BpbdDashboardClient } from "./BpbdDashboardClient";

async function BpbdDashboardContent() {
  const cookieStore = await cookies();
  const token = cookieStore.get(STAFF_COOKIE_NAME)?.value;
  const session = verifyToken<StaffSessionPayload>(token);

  if (!session) {
    redirect("/login");
  }

  // Strict RBAC: Akun RT tidak diizinkan mengakses dasbor agregat kota BPBD
  if (session.role !== "BPBD") {
    redirect("/dashboard/rt");
  }

  const stats = await householdRepository.getAggregatedBpbdStats(
    session.areaCode
  );

  return <BpbdDashboardClient official={session} stats={stats} />;
}

export default function BpbdDashboardPage() {
  return (
    <Suspense
      fallback={
        <AccessibleSuspenseFallback
          title="Dasbor Analitik Wilayah BPBD"
          message="Memuat rekap kesiapsiagaan tingkat daerah..."
        />
      }
    >
      <BpbdDashboardContent />
    </Suspense>
  );
}
