import { NextResponse } from "next/server";
import { loginWithPassword, sessionCookie } from "@/lib/auth-server";
import { acceptDemoInvite } from "@/lib/demo-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null) as { token?: string; password?: string } | null;
  if (!body?.token || !body.password) {
    return NextResponse.json({ error: "The invite link and a new password are required." }, { status: 400 });
  }
  try {
    const accepted = await acceptDemoInvite(body.token, body.password);
    if ("error" in accepted) return NextResponse.json({ error: accepted.error }, { status: 400 });
    const signedIn = await loginWithPassword(accepted.email, body.password);
    if ("error" in signedIn) return NextResponse.json({ error: "The password was saved, but sign-in did not start." }, { status: 400 });
    const response = NextResponse.json({ user: signedIn.user });
    const cookie = sessionCookie(signedIn.token, signedIn.expires);
    response.cookies.set(cookie.name, cookie.value, cookie.options);
    return response;
  } catch {
    return NextResponse.json({ error: "Invites need DATABASE_URL." }, { status: 503 });
  }
}
