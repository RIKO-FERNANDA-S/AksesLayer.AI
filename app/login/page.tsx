// app/login/page.tsx
import React, { Suspense } from "react";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import {
  DEVICE_COOKIE_NAME,
  DeviceSessionPayload,
  verifyToken,
} from "@/lib/auth-security";
import { LoginClient } from "./LoginClient";
import { LoginSkeleton } from "@/components/ui/PageSkeletons";

async function LoginSessionGate() {
  await connection();
  const cookieStore = await cookies();
  const deviceCookie = cookieStore.get(DEVICE_COOKIE_NAME)?.value;

  if (deviceCookie) {
    const payload = verifyToken<DeviceSessionPayload>(deviceCookie);
    if (payload?.householdId && payload?.isPrimary) {
      redirect("/warga");
    }
  }

  return <LoginClient />;
}

export default function UnifiedLoginPage() {
  return (
    <Suspense fallback={<LoginSkeleton />}>
      <LoginSessionGate />
    </Suspense>
  );
}
