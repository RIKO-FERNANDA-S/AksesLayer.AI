// app/dashboard/bpbd/page.tsx
import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  STAFF_COOKIE_NAME,
  StaffSessionPayload,
  verifyToken,
} from "@/lib/auth-security";
import { householdRepository } from "@/lib/prisma";
import { BpbdDashboardClient } from "./BpbdDashboardClient";

export default async function BpbdDashboardPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(STAFF_COOKIE_NAME)?.value;
  const session = verifyToken<StaffSessionPayload>(token);

  if (!session) {
    redirect("/petugas/login");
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
