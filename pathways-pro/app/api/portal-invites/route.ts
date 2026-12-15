import { NextResponse } from "next/server";
import { COUNSELORS } from "@/lib/users";
import { buildPortalInvite, claimPath, draftPortalMessage, type PortalKind } from "@/lib/portal-invites";
import { signPortalInvite } from "@/lib/portal-invite-token.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Creates a pending portal invite and returns the claim link plus a draft
// the counselor sends. This route does not send email.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null) as {
    kind?: PortalKind;
    recordId?: string;
    orgName?: string;
    contactName?: string;
    email?: string;
    counselorName?: string;
    counselorEmail?: string;
  } | null;
  if (!body) return NextResponse.json({ error: "Invalid invitation." }, { status: 400 });

  const counselorEmail = (body.counselorEmail ?? "").toLowerCase().trim();
  const counselor = COUNSELORS[counselorEmail];
  if (!counselor) {
    return NextResponse.json({ error: "Only a counselor or administrator can invite someone to a portal." }, { status: 403 });
  }

  const built = buildPortalInvite({
    kind: body.kind as PortalKind,
    recordId: body.recordId ?? "",
    orgName: body.orgName ?? "",
    contactName: body.contactName,
    email: body.email ?? "",
    counselorName: body.counselorName || counselor.name,
    counselorEmail,
  });
  if (!built.ok) return NextResponse.json({ error: built.error }, { status: 400 });
  if (built.invite.kind !== "business" && built.invite.kind !== "vendor" && built.invite.kind !== "partner") {
    return NextResponse.json({ error: "Choose a business, vendor, or employment partner record." }, { status: 400 });
  }

  const token = signPortalInvite(built.invite);
  const claimUrl = claimPath(token);
  return NextResponse.json({
    ok: true,
    emailSent: false,
    invite: built.invite,
    token,
    claimUrl,
    draft: draftPortalMessage(built.invite, claimUrl),
  });
}
