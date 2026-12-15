import { NextResponse } from "next/server";
import { demoPasswordMatches, isDemoAccount } from "@/lib/passwords.server";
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
  if (!body) return NextResponse.json({ error: "Sign in failed." }, { status: 400 });

  if (body.demoEmail) {
    const email = body.demoEmail.toLowerCase().trim();
    if (!isDemoAccount(email)) return NextResponse.json({ error: "Unknown demo account." }, { status: 401 });
    const user = findDemoUser(email);
    if (!user) return NextResponse.json({ error: "Unknown demo account." }, { status: 401 });
    return NextResponse.json({ user: withoutPassword(user) });
  }

  const email = (body.email ?? "").toLowerCase().trim();
  const password = body.password ?? "";
  if (!email || !password || !demoPasswordMatches(email, password)) {
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  }
  const user = findDemoUser(email);
  if (!user) return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  return NextResponse.json({ user: withoutPassword(user) });
}
