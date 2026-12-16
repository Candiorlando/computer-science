import { NextResponse } from "next/server";
import { MASTER_ADMIN_EMAIL } from "./demo-access";
import { DEMO_DATABASE_UNAVAILABLE } from "./demo-invites";
import { databaseFailure, demoInviteService } from "./demo-invite-store.server";
import {
  clearDemoSessionCookie,
  demoSessionCookie,
  demoSigningMaterial,
  readDemoSessionFromRequest,
  signDemoSession,
} from "./demo-invite-token.server";
import type { DemoService } from "./demo-invite-service";

export function json(body: unknown, status = 200, cookie?: string) {
  const response = NextResponse.json(body, { status });
  if (cookie) response.headers.append("Set-Cookie", cookie);
  return response;
}

export function masterRequiredResponse(req: Request) {
  if (!demoSigningMaterial().persistent && process.env.NODE_ENV === "production") {
    return json({ error: DEMO_DATABASE_UNAVAILABLE }, 503);
  }
  const session = readDemoSessionFromRequest(req);
  if (!session || session.kind !== "master" || session.email !== MASTER_ADMIN_EMAIL) {
    return json({ error: "Master Administrator access required." }, 403);
  }
  return null;
}

export async function withDemoService(
  run: (service: DemoService) => Promise<NextResponse>,
): Promise<NextResponse> {
  try {
    const service = await demoInviteService();
    return await run(service);
  } catch (error) {
    if (databaseFailure(error)) {
      console.error("demo invite database unavailable", error instanceof Error ? error.name : "error");
      return json({ error: DEMO_DATABASE_UNAVAILABLE }, 503);
    }
    console.error("demo invite request failed", error instanceof Error ? error.name : "error");
    return json({ error: "Demo invites are unavailable right now." }, 500);
  }
}

export function sessionCookieFor(kind: "master" | "demo", email: string): string {
  return demoSessionCookie(signDemoSession({ kind, email }));
}

export function clearedSessionCookie(): string {
  return clearDemoSessionCookie();
}
