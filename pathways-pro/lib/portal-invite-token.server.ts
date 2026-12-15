import { createHmac, timingSafeEqual } from "node:crypto";
import type { PortalInviteRecord } from "./portal-invites";

// Preview signing key. Override with PORTAL_INVITE_SECRET when one is set.
// This is not a user password.
const SECRET = process.env.PORTAL_INVITE_SECRET || "pathways-pro-portal-invite-v1";

export function signPortalInvite(invite: PortalInviteRecord): string {
  const body = Buffer.from(JSON.stringify(invite)).toString("base64url");
  const sig = createHmac("sha256", SECRET).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function readPortalInvite(token: string): PortalInviteRecord | null {
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = createHmac("sha256", SECRET).update(body).digest("base64url");
  const left = Buffer.from(sig);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  try {
    const invite = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as PortalInviteRecord;
    if (!invite?.id || !invite.email || !invite.recordId || !invite.kind) return null;
    if (invite.exp < Date.now()) return null;
    return invite;
  } catch {
    return null;
  }
}
