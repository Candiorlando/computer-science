import { NextResponse } from "next/server";
import { loginWithPassword, sessionCookie } from "@/lib/auth-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null) as { email?: string; password?: string } | null;
  const email = body?.email ?? "";
  const password = body?.password ?? "";
  if (!email || !password) {
    return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
  }
  try {
    const result = await loginWithPassword(email, password);
    if ("error" in result) {
      const status = result.error === "rate-limited" ? 429 : 401;
      const error = result.error === "rate-limited"
        ? "Too many sign-in attempts. Wait 15 minutes and try again."
        : result.error === "expired"
          ? "This demo access has expired."
          : result.error === "revoked"
            ? "This demo access was revoked."
            : "Invalid email or password.";
      return NextResponse.json({ error }, { status });
    }
    const response = NextResponse.json({ user: result.user });
    const cookie = sessionCookie(result.token, result.expires);
    response.cookies.set(cookie.name, cookie.value, cookie.options);
    return response;
  } catch {
    return NextResponse.json({
      error: "Sign-in needs a database. Set DATABASE_URL, MASTER_ADMIN_EMAIL, and MASTER_ADMIN_PASSWORD in Vercel, then run the Prisma migration.",
    }, { status: 503 });
  }
}
