// app/api/auth/warga-logout/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { DEVICE_COOKIE_NAME } from "@/lib/auth-security";

export async function POST() {
  const cookieStore = await cookies();
  cookieStore.delete(DEVICE_COOKIE_NAME);
  return NextResponse.json({ success: true });
}
