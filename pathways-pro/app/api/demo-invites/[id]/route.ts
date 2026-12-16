import { json, masterRequiredResponse, withDemoService } from "@/lib/demo-invite-http.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const denied = masterRequiredResponse(req);
  if (denied) return denied;
  const { id } = await context.params;
  const body = await req.json().catch(() => null) as { action?: string } | null;
  if (body?.action !== "revoke" && body?.action !== "extend") {
    return json({ error: "Choose revoke or extend." }, 400);
  }
  return withDemoService(async (service) => {
    const result = body.action === "revoke"
      ? await service.revokeDemoInvite(id)
      : await service.extendDemoInvite(id);
    if (!result.ok) return json({ error: result.error }, 400);
    const invites = await service.listDemoInvites();
    return json({ ok: true, invites });
  });
}
