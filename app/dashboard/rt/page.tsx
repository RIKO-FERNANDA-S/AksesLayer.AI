// app/dashboard/rt/page.tsx
import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  STAFF_COOKIE_NAME,
  StaffSessionPayload,
  verifyToken,
} from "@/lib/auth-security";
import { householdRepository } from "@/lib/prisma";
import { RtDashboardClient } from "./RtDashboardClient";

export default async function RtDashboardPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(STAFF_COOKIE_NAME)?.value;
  const session = verifyToken<StaffSessionPayload>(token);

  if (!session) {
    redirect("/petugas/login");
  }

  // Strict RBAC: Akun BPBD dilarang mengakses rincian unit rumah tangga tingkat RT
  if (session.role !== "RT") {
    redirect("/dashboard/bpbd");
  }

  const initialHouseholds = await householdRepository.getSanitizedRtHouseholds(
    session.areaCode
  );

  return (
    <RtDashboardClient
      official={session}
      initialHouseholds={initialHouseholds}
    />
  );
}
