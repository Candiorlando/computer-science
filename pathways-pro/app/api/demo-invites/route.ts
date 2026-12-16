import { masterRequiredResponse, withDemoService, json } from "@/lib/demo-invite-http.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Creates a pending demo invite and returns the claim link plus a draft.
// This route does not send email. Master admin only.
export async function POST(req: Request) {
  const denied = masterRequiredResponse(req);
  if (denied) return denied;
  const body = await req.json().catch(() => null) as {
    organizationName?: string;
    contactName?: string;
    email?: string;
    tenantType?: string;
    accessRole?: string;
    accessDays?: number;
  } | null;
  if (!body) return json({ error: "Enter the demo invitation." }, 400);
  return withDemoService(async (service) => {
    const created = await service.createDemoInvite(body);
    if (!created.ok) return json({ error: created.error }, 400);
    return json({
      ok: true,
      emailSent: created.emailSent,
      invite: created.invite,
      token: created.token,
      claimUrl: created.claimUrl,
      draft: created.draft,
    });
  });
}

export async function GET(req: Request) {
  const denied = masterRequiredResponse(req);
  if (denied) return denied;
  return withDemoService(async (service) => {
    const invites = await service.listDemoInvites();
    return json({ ok: true, invites });
  });
}
