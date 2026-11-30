// app/api/auth/staff-login/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { householdRepository } from "@/lib/prisma";
import {
  STAFF_COOKIE_NAME,
  StaffSessionPayload,
  signToken,
  verifySecret,
} from "@/lib/auth-security";

const StaffLoginSchema = z.object({
  officialId: z.string().min(2, "ID Wilayah / Instansi wajib diisi"),
  password: z.string().min(2, "Kata Sandi Petugas wajib diisi"),
});

export async function POST(req: Request) {
  try {
    const rawBody = await req.json();
    const parsed = StaffLoginSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "ID Instansi dan Kata Sandi wajib diisi." },
        { status: 400 }
      );
    }

    const officialId = parsed.data.officialId.trim().toUpperCase();
    const account = await householdRepository.findOfficialById(officialId);

    if (!account || !verifySecret(parsed.data.password, account.passwordHash)) {
      return NextResponse.json(
        {
          error:
            "ID Wilayah / Instansi atau Kata Sandi Petugas tidak sesuai. Silakan gunakan tombol akun demo di bawah formulir.",
        },
        { status: 401 }
      );
    }

    const sessionPayload: StaffSessionPayload = {
      officialId: account.officialId,
      role: account.role,
      areaCode: account.areaCode,
      name: account.name,
    };

    const signedSession = signToken(sessionPayload);
    const cookieStore = await cookies();
    cookieStore.set(STAFF_COOKIE_NAME, signedSession, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12, // 12 jam
    });

    const redirectTo =
      account.role === "RT" ? "/dashboard/rt" : "/dashboard/bpbd";

    return NextResponse.json({
      success: true,
      account: sessionPayload,
      redirectTo,
    });
  } catch (err: unknown) {
    console.error("[Staff Login API] Error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memverifikasi akun petugas." },
      { status: 500 }
    );
  }
}
