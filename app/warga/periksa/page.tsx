// app/warga/periksa/page.tsx
import React, { Suspense } from "react";
import { cookies } from "next/headers";
import {
  DEVICE_COOKIE_NAME,
  DeviceSessionPayload,
  verifyToken,
} from "@/lib/auth-security";
import { householdRepository } from "@/lib/prisma";
import { PeriksaClient } from "./PeriksaClient";
import PeriksaLoading from "./loading";

async function PeriksaSessionContent() {
  const cookieStore = await cookies();
  const token = cookieStore.get(DEVICE_COOKIE_NAME)?.value;
  const session = verifyToken<DeviceSessionPayload>(token);

  let household = null;

  if (session?.householdId) {
    const record = await householdRepository.findOrCreateHousehold({
      householdId: session.householdId,
      familyCode: session.familyCode,
    });
    household = {
      id: record.id,
      familyCode: record.familyCode,
      rtCode: record.rtCode,
      vulnerabilityType: record.vulnerabilityType,
      companionCount: record.companionCount,
      streetAddress: record.streetAddress,
    };
  }

  return <PeriksaClient household={household} />;
}

export default function WargaPeriksaPage() {
  return (
    <Suspense fallback={<PeriksaLoading />}>
      <PeriksaSessionContent />
    </Suspense>
  );
}
