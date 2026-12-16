import { NextResponse } from "next/server";
import { MASTER_ADMIN_EMAIL } from "@/lib/demo-access";
import { json, sessionCookieFor, withDemoService } from "@/lib/demo-invite-http.server";
import { evaluateLogin } from "@/lib/passwords.server";
import {
  getAllBusinessUsers,
  getAllClients,
  getAllPartnerUsers,
  getAllVendorUsers,
  COUNSELORS,
  type AnyUser,
} from "@/lib/users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function withoutPassword(user: AnyUser): AnyUser {
  return { ...user, password: "" };
}

function findDemoUser(email: string): AnyUser | null {
  const key = email.toLowerCase();
  return (
    COUNSELORS[key] ??
    getAllClients()[key] ??
    getAllBusinessUsers()[key] ??
    getAllVendorUsers()[key] ??
    getAllPartnerUsers()[key] ??
    null
  );
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null) as { email?: string; password?: string; demoEmail?: string } | null;
  const decision = evaluateLogin(body);
  if (decision.kind === "accept") {
    const user = findDemoUser(decision.email);
    if (!user) return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    if (decision.email === MASTER_ADMIN_EMAIL) {
      return json({ user: withoutPassword(user) }, 200, sessionCookieFor("master", decision.email));
    }
    return NextResponse.json({ user: withoutPassword(user) });
  }
  if (decision.status === 403) {
    return NextResponse.json({ error: decision.error }, { status: 403 });
  }
  const email = (body?.email ?? "").trim().toLowerCase();
  const password = body?.password ?? "";
  if (!email || !password || email === MASTER_ADMIN_EMAIL) {
    return NextResponse.json({ error: decision.error }, { status: decision.status });
  }
  return withDemoService(async (service) => {
    const demo = await service.authorizeDemoLogin(email, password);
    if (demo.kind === "accept") {
      return json({ user: demo.user }, 200, sessionCookieFor("demo", demo.user.email));
    }
    if (demo.kind === "ended") return json({ error: demo.error }, 403);
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  });
}
