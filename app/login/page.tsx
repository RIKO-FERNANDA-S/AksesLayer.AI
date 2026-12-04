// app/login/page.tsx
import React, { Suspense } from "react";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import {
  DEVICE_COOKIE_NAME,
  STAFF_COOKIE_NAME,
  DeviceSessionPayload,
  StaffSessionPayload,
  verifyToken,
} from "@/lib/auth-security";
import { LoginClient } from "./LoginClient";
import { LoginSkeleton } from "@/components/ui/PageSkeletons";

interface LoginPageProps {
  searchParams?: Promise<{ kode?: string; pin?: string }>;
}

async function LoginSessionGate({ searchParams }: LoginPageProps) {
  await connection();
  const resolvedParams = searchParams ? await searchParams : undefined;
  const hasMagicInvite = Boolean(resolvedParams?.kode?.trim());

  if (!hasMagicInvite) {
    const cookieStore = await cookies();

    const deviceCookie = cookieStore.get(DEVICE_COOKIE_NAME)?.value;
    if (deviceCookie) {
      const payload = verifyToken<DeviceSessionPayload>(deviceCookie);
      if (payload?.householdId && payload?.isPrimary) {
        redirect("/warga");
      }
    }

    const staffCookie = cookieStore.get(STAFF_COOKIE_NAME)?.value;
    if (staffCookie) {
      const staffPayload = verifyToken<StaffSessionPayload>(staffCookie);
      if (staffPayload?.role === "RT") {
        redirect("/dashboard/rt");
      }
      if (staffPayload?.role === "BPBD") {
        redirect("/dashboard/bpbd");
      }
    }
  }

  return <LoginClient />;
}

export default function UnifiedLoginPage({ searchParams }: LoginPageProps) {
  return (
    <Suspense fallback={<LoginSkeleton />}>
      <LoginSessionGate searchParams={searchParams} />
    </Suspense>
  );
}
