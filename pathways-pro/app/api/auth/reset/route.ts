import { NextResponse } from "next/server";
import { confirmPasswordReset, requestPasswordReset } from "@/lib/auth-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null) as { email?: string; token?: string; password?: string } | null;
  try {
    if (body?.token && body.password) {
      const result = await confirmPasswordReset(body.token, body.password);
      if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
      return NextResponse.json({ ok: true });
    }
    if (!body?.email) return NextResponse.json({ error: "Email is required." }, { status: 400 });
    await requestPasswordReset(body.email);
    return NextResponse.json({
      ok: true,
      message: "If an account exists, a reset was recorded. No email was sent because an email provider is not configured.",
    });
  } catch {
    return NextResponse.json({ error: "Password reset needs DATABASE_URL." }, { status: 503 });
  }
}
