import { DEMO_NO_PUBLIC_SIGNUP } from "@/lib/demo-invites";
import { json, sessionCookieFor, withDemoService } from "@/lib/demo-invite-http.server";
import { readDemoInviteToken } from "@/lib/demo-invite-token.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The only way to create a demo login. A valid single-use invite token
// and the invited email are both required. There is no public sign-up.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null) as {
    token?: string;
    email?: string;
    password?: string;
  } | null;
  const token = body?.token?.trim() ?? "";
  if (!token || !readDemoInviteToken(token)) {
    return json({ error: token ? "This invitation is not valid." : DEMO_NO_PUBLIC_SIGNUP }, 400);
  }
  const email = (body?.email ?? "").trim().toLowerCase();
  const payload = readDemoInviteToken(token);
  if (!payload || email !== payload.email) {
    return json({ error: "This invitation is for a different email address." }, 403);
  }
  return withDemoService(async (service) => {
    const claimed = await service.claimDemoInvite({
      token,
      email,
      password: body?.password ?? "",
    });
    if (!claimed.ok) {
      const status = claimed.error === "This invitation is for a different email address." ? 403 : 400;
      return json({ error: claimed.error }, status);
    }
    return json(
      { ok: true, user: claimed.user },
      200,
      sessionCookieFor("demo", claimed.user.email),
    );
  });
}
