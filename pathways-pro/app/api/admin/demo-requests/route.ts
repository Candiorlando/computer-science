import { NextResponse } from "next/server";
import { readSession, SESSION_COOKIE } from "@/lib/auth-server";
import { issueDemoInvite, markInviteDelivery, revokeDemoRequest } from "@/lib/demo-access";
import { defaultInviteBody, inviteStatus, renderInvite } from "@/lib/demo-invite";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/send-email";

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
    return NextResponse.json({
      requests: requests.map((request) => ({
        ...request,
        status: inviteStatus(request),
      })),
      defaultBody: defaultInviteBody(),
    });
  } catch {
    return NextResponse.json({ error: "Demo requests need DATABASE_URL." }, { status: 503 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await admin(req);
    if (!user) return NextResponse.json({ error: "Not permitted." }, { status: 403 });
    const body = await req.json().catch(() => null) as { id?: string; action?: string; subject?: string; message?: string } | null;
    if (!body?.id || !body.action) return NextResponse.json({ error: "Missing request." }, { status: 400 });
    if (body.action === "revoke") {
      const result = await revokeDemoRequest(body.id, user.id);
      if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
      return NextResponse.json({ ok: true });
    }
    if (body.action !== "approve" && body.action !== "send") {
      return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    }
    const existing = await prisma.demoRequest.findUnique({ where: { id: body.id } });
    if (!existing) return NextResponse.json({ error: "Request not found." }, { status: 404 });
    if (body.action === "approve" && existing.status !== "pending") {
      return NextResponse.json({ error: "That request is not pending. Use Send invite to resend." }, { status: 400 });
    }
    if (body.action === "send" && existing.status === "pending") {
      return NextResponse.json({ error: "Approve the request before sending another invite." }, { status: 400 });
    }
    const issued = await issueDemoInvite(body.id, user.id);
    if ("error" in issued) return NextResponse.json({ error: issued.error }, { status: 400 });
    const origin = (process.env.AUTH_URL || new URL(req.url).origin).replace(/\/$/, "");
    const inviteLink = `${origin}/invite?token=${issued.token}`;
    const text = renderInvite({
      body: body.message?.trim() || defaultInviteBody(),
      name: issued.name,
      organization: issued.organization,
      expiresAt: issued.expiresAt,
      inviteLink,
    });
    const subject = body.subject?.trim() || "Your Pathways Pro demo";
    const delivery = await sendEmail({ to: issued.email, subject, text });
    await prisma.outboundMessage.create({
      data: {
        toEmail: issued.email,
        subject,
        body: text,
        status: delivery.sent ? "sent" : "not-sent",
      },
    });
    await markInviteDelivery(body.id, delivery.sent);
    return NextResponse.json({
      ok: true,
      email: issued.email,
      expiresAt: issued.expiresAt,
      emailSent: delivery.sent,
      inviteUrl: delivery.sent ? undefined : inviteLink,
      reason: delivery.sent ? undefined : delivery.reason,
    });
  } catch {
    return NextResponse.json({ error: "Demo requests need DATABASE_URL." }, { status: 503 });
  }
}
