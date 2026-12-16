import { json, withDemoService } from "@/lib/demo-invite-http.server";
import { readDemoInviteToken } from "@/lib/demo-invite-token.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null) as { token?: string } | null;
  const token = body?.token?.trim() ?? "";
  if (!token || !readDemoInviteToken(token)) {
    return json({ error: "This invitation is not valid." }, 404);
  }
  return withDemoService(async (service) => {
    const found = await service.lookupDemoInvite(token);
    if (!found.ok) return json({ error: found.error }, found.status);
    return json({ ok: true, kind: found.kind, invite: found.invite });
  });
}
