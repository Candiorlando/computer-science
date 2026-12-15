import { NextResponse } from "next/server";
import { readPortalInvite } from "@/lib/portal-invite-token.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null) as { token?: string } | null;
  const invite = body?.token ? readPortalInvite(body.token) : null;
  if (!invite) {
    return NextResponse.json({ error: "This invitation is not valid." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, invite });
}
