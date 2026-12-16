import { DEMO_ENDED_MESSAGE, daysLeft } from "@/lib/demo-invites";
import { clearedSessionCookie, json, withDemoService } from "@/lib/demo-invite-http.server";
import { readDemoSessionFromRequest } from "@/lib/demo-invite-token.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = readDemoSessionFromRequest(req);
  if (!session) return json({ ok: true, kind: "anonymous" });
  if (session.kind === "master") return json({ ok: true, kind: "master" });
  return withDemoService(async (service) => {
    const decision = await service.authorizeDemoRequest(session.email);
    if (!decision.allow) {
      return json({ error: decision.error || DEMO_ENDED_MESSAGE }, 403, clearedSessionCookie());
    }
    return json({
      ok: true,
      kind: "demo",
      daysLeft: daysLeft(Date.parse(decision.account.accessExpiresAt), Date.now()),
      organizationName: decision.account.organizationName,
      accessExpiresAt: decision.account.accessExpiresAt,
    });
  });
}
