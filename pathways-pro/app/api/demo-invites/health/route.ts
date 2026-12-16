import { DEMO_DATABASE_UNAVAILABLE } from "@/lib/demo-invites";
import { databaseFailure, ensureDemoInviteTables } from "@/lib/demo-invite-store.server";
import { json } from "@/lib/demo-invite-http.server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Confirms the production database can store demo invites. Returns no invite rows.
export async function GET() {
  try {
    await ensureDemoInviteTables();
    await prisma.$queryRaw`SELECT 1`;
    return json({ ok: true, storage: "postgres" });
  } catch (error) {
    if (databaseFailure(error)) {
      console.error("demo invite database unavailable", error instanceof Error ? error.name : "error");
      return json({ error: DEMO_DATABASE_UNAVAILABLE }, 503);
    }
    console.error("demo invite health failed", error instanceof Error ? error.name : "error");
    return json({ error: DEMO_DATABASE_UNAVAILABLE }, 503);
  }
}
