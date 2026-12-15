import { NextResponse } from "next/server";
import { readSession, SESSION_COOKIE } from "@/lib/auth-server";
import { approveDemoRequest, revokeDemoRequest } from "@/lib/demo-access";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function admin(req: Request) {
  const token = req.headers.get("cookie")?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${SESSION_COOKIE}=`))?.slice(SESSION_COOKIE.length + 1);
  const user = await readSession(token);
  if (!user || user.platformAccess !== "SUPER_ADMIN") return null;
  return user;
}

export async function GET(req: Request) {
  try {
    const user = await admin(req);
    if (!user) return NextResponse.json({ error: "Not permitted." }, { status: 403 });
    const requests = await prisma.demoRequest.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
    return NextResponse.json({ requests });
  } catch {
    return NextResponse.json({ error: "Demo requests need DATABASE_URL." }, { status: 503 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await admin(req);
    if (!user) return NextResponse.json({ error: "Not permitted." }, { status: 403 });
    const body = await req.json().catch(() => null) as { id?: string; action?: string } | null;
    if (!body?.id || !body.action) return NextResponse.json({ error: "Missing request." }, { status: 400 });
    if (body.action === "approve") {
      const result = await approveDemoRequest(body.id, user.id);
      if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
      return NextResponse.json({
        ok: true,
        email: result.email,
        expiresAt: result.expiresAt,
        temporaryPassword: result.temporaryPassword,
        emailSent: false,
      });
    }
    if (body.action === "revoke") {
      const result = await revokeDemoRequest(body.id, user.id);
      if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
      return NextResponse.json({ ok: true });
    }
    if (body.action === "notify") {
      const request = await prisma.demoRequest.findUnique({ where: { id: body.id } });
      if (!request) return NextResponse.json({ error: "Request not found." }, { status: 404 });
      await prisma.outboundMessage.create({
        data: {
          toEmail: request.email,
          subject: "Your Pathways Pro demo",
          body: "The master admin asked to notify this requester. No email provider is configured, so the message was stored and not sent.",
          status: "not-sent",
        },
      });
      return NextResponse.json({ ok: true, emailSent: false });
    }
    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Demo requests need DATABASE_URL." }, { status: 503 });
  }
}
