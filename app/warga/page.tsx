// app/warga/page.tsx
import React, { Suspense } from "react";
import { cookies } from "next/headers";
import {
  DEVICE_COOKIE_NAME,
  DeviceSessionPayload,
  verifyToken,
} from "@/lib/auth-security";
import { householdRepository } from "@/lib/prisma";
import { AccessibleSuspenseFallback } from "@/components/ui/AccessibleSuspenseFallback";
import InclusiveMitigationApp from "@/app/sandbox/page";

async function WargaSessionContent() {
  const cookieStore = await cookies();
  const token = cookieStore.get(DEVICE_COOKIE_NAME)?.value;
  const session = verifyToken<DeviceSessionPayload>(token);

  if (session?.householdId) {
    // Pastikan sesi rumah tervalidasi secara dinamis per request tanpa caching lintas pengguna
    await householdRepository.findOrCreateHousehold({
      householdId: session.householdId,
      familyCode: session.familyCode,
    });
  }

  return <InclusiveMitigationApp />;
}

export default function WargaPage() {
  return (
    <Suspense
      fallback={
        <AccessibleSuspenseFallback
          title="Mode Warga & Keluarga"
          message="Memuat catatan dan panduan aman rumah Anda..."
        />
      }
    >
      <WargaSessionContent />
    </Suspense>
  );
}
