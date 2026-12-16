import { clearedSessionCookie, json, withDemoService } from "@/lib/demo-invite-http.server";
import { readDemoSessionFromRequest } from "@/lib/demo-invite-token.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = readDemoSessionFromRequest(req);
  if (!session || session.kind !== "demo") {
    return json({ error: "Demo access required." }, 401);
  }
  return withDemoService(async (service) => {
    const workspace = await service.sampleWorkspace(session.email);
    if (!workspace.allow) {
      return json({ error: workspace.error }, 403, clearedSessionCookie());
    }
    return json({
      ok: true,
      organizationName: workspace.organizationName,
      tenantType: workspace.tenantType,
      accessExpiresAt: workspace.accessExpiresAt,
      samples: workspace.samples,
    });
  });
}
