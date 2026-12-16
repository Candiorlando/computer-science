import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { DEMO_ENDED_MESSAGE } from "@/lib/demo-invites";
import { clearDemoSessionCookie, readDemoSessionFromRequest } from "@/lib/demo-invite-token.server";

export const runtime = "nodejs";

const OPEN_PATHS = new Set([
  "/api/auth/login",
  "/api/demo-invites/claim",
  "/api/demo-invites/lookup",
  "/api/demo-invites/health",
  "/api/portal-invites/lookup",
]);

// Expired or revoked demo sessions are refused on every API route.
// The decision is loaded from Postgres, not from the page.
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (!pathname.startsWith("/api/") || OPEN_PATHS.has(pathname)) return NextResponse.next();
  const session = readDemoSessionFromRequest(request);
  if (!session || session.kind !== "demo") return NextResponse.next();
  try {
    const { demoInviteService } = await import("@/lib/demo-invite-store.server");
    const service = await demoInviteService();
    const decision = await service.authorizeDemoRequest(session.email);
    if (decision.allow) return NextResponse.next();
    const response = NextResponse.json({ error: decision.error || DEMO_ENDED_MESSAGE }, { status: 403 });
    response.headers.append("Set-Cookie", clearDemoSessionCookie());
    return response;
  } catch {
    const response = NextResponse.json({ error: DEMO_ENDED_MESSAGE }, { status: 403 });
    response.headers.append("Set-Cookie", clearDemoSessionCookie());
    return response;
  }
}

export const config = {
  matcher: ["/api/:path*"],
};
