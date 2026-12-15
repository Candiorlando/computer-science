import { NextResponse } from "next/server";
import { readSession, SESSION_COOKIE } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const token = req.headers.get("cookie")?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${SESSION_COOKIE}=`))?.slice(SESSION_COOKIE.length + 1);
  try {
    const user = await readSession(token);
    if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    const body = await req.json().catch(() => null) as { caseId?: string } | null;
    const caseId = body?.caseId?.trim();
    if (!caseId) return NextResponse.json({ error: "Case id is required." }, { status: 400 });
    if (user.platformAccess !== "SUPER_ADMIN" && user.tenantId) {
      const owned = await prisma.tenantClient.findFirst({
        where: { tenantId: user.tenantId, id: caseId },
      });
      if (!owned) return NextResponse.json({ error: "Not permitted." }, { status: 403 });
    }
    await prisma.auditLog.create({
      data: {
        userId: user.id,
        tenantId: user.tenantId,
        action: "view-case",
        resource: `case:${caseId}`,
      },
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Audit log needs DATABASE_URL." }, { status: 503 });
  }
}
