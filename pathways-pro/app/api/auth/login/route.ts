import { NextResponse } from "next/server";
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
  if (decision.kind === "reject") {
    return NextResponse.json({ error: decision.error }, { status: decision.status });
  }
  const user = findDemoUser(decision.email);
  if (!user) return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  return NextResponse.json({ user: withoutPassword(user) });
}
