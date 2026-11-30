// app/api/auth/staff-logout/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { STAFF_COOKIE_NAME } from "@/lib/auth-security";

export async function POST() {
  const cookieStore = await cookies();
  cookieStore.delete(STAFF_COOKIE_NAME);
  return NextResponse.json({
    success: true,
    redirectTo: "/petugas/login",
  });
}
