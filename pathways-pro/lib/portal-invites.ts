// Pending portal invites for businesses, vendors, and employment partners.
// Creating an invite does not send email. The counselor copies the claim
// link and the draft message and sends them.

import { isPublicDemoAccount, MASTER_ADMIN_EMAIL } from "./demo-access";
import {
  grantPortalPassword,
  registerBusinessUser,
  registerPartnerUser,
  registerVendorUser,
  type BusinessScopeRole,
  type PartnerOrgType,
  type VendorType,
} from "./users";

export const PORTAL_INVITE_NOTE =
  "Portal access is by invitation from your counselor.";

export type PortalKind = "business" | "vendor" | "partner";

export interface PortalInviteRecord {
  id: string;
  kind: PortalKind;
  recordId: string;
  orgName: string;
  contactName: string;
  email: string;
  counselorName: string;
  counselorEmail: string;
  exp: number;
  status: "pending" | "claimed";
  createdAt: string;
  claimedAt?: string;
}

const STORE_KEY = "pathways-pro:portal-invites-v1";
const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

export function portalRoleLabel(kind: PortalKind): string {
  if (kind === "business") return "business";
  if (kind === "vendor") return "vendor";
  return "employment partner";
}

export function newPortalInviteId(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function buildPortalInvite(input: {
  id?: string;
  kind: PortalKind;
  recordId: string;
  orgName: string;
  contactName?: string;
  email: string;
  counselorName: string;
  counselorEmail: string;
  now?: number;
}): { ok: true; invite: PortalInviteRecord } | { ok: false; error: string } {
  if (input.kind !== "business" && input.kind !== "vendor" && input.kind !== "partner") {
    return { ok: false, error: "Choose a business, vendor, or employment partner record." };
  }
  const email = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: "Enter the email address for this portal contact." };
  }
  if (!input.recordId.trim() || !input.orgName.trim()) {
    return { ok: false, error: "This record is missing an organization." };
  }
  if (!input.counselorEmail.trim()) {
    return { ok: false, error: "A counselor has to send this invitation." };
  }
  const now = input.now ?? Date.now();
  return {
    ok: true,
    invite: {
      id: input.id ?? newPortalInviteId(),
      kind: input.kind,
      recordId: input.recordId,
      orgName: input.orgName.trim(),
      contactName: (input.contactName ?? "").trim() || input.orgName.trim(),
      email,
      counselorName: input.counselorName.trim() || "Your counselor",
      counselorEmail: input.counselorEmail.trim().toLowerCase(),
      exp: now + FOURTEEN_DAYS_MS,
      status: "pending",
      createdAt: new Date(now).toISOString(),
    },
  };
}

export function draftPortalMessage(invite: PortalInviteRecord, claimUrl: string): string {
  return [
    `Hello ${invite.contactName},`,
    "",
    `${invite.counselorName} invited ${invite.orgName} to the Pathways Pro ${portalRoleLabel(invite.kind)} portal.`,
    PORTAL_INVITE_NOTE,
    "",
    `Set your password with this link: ${claimUrl}`,
    "",
    "This invitation is pending until the link is used. It was not emailed automatically.",
  ].join("\n");
}

export function claimPath(token: string): string {
  return `/claim-account?token=${encodeURIComponent(token)}`;
}

function readStore(): PortalInviteRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    return raw ? (JSON.parse(raw) as PortalInviteRecord[]) : [];
  } catch {
    return [];
  }
}

function writeStore(rows: PortalInviteRecord[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORE_KEY, JSON.stringify(rows));
}

export function rememberPortalInvite(invite: PortalInviteRecord) {
  const rows = readStore().filter((row) => row.id !== invite.id);
  rows.unshift(invite);
  writeStore(rows);
}

export function invitesForRecord(kind: PortalKind, recordId: string): PortalInviteRecord[] {
  return readStore().filter((row) => row.kind === kind && row.recordId === recordId);
}

export function markPortalInviteClaimed(id: string) {
  const now = new Date().toISOString();
  writeStore(
    readStore().map((row) =>
      row.id === id ? { ...row, status: "claimed", claimedAt: now } : row,
    ),
  );
}

export function splitContactName(contactName: string): { firstName: string; lastName: string } {
  const parts = contactName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: "Portal", lastName: "Contact" };
  if (parts.length === 1) return { firstName: parts[0], lastName: "Contact" };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

export function openPortalAccount(
  invite: PortalInviteRecord,
  password: string,
): { ok: true } | { ok: false; error: string } {
  if (invite.exp < Date.now()) return { ok: false, error: "This invitation has expired." };
  if (isPublicDemoAccount(invite.email) || invite.email.toLowerCase() === MASTER_ADMIN_EMAIL) {
    return { ok: false, error: "This address cannot be used for a portal invitation." };
  }
  const { firstName, lastName } = splitContactName(invite.contactName);
  if (invite.kind === "business") {
    const result = registerBusinessUser({
      firstName,
      lastName,
      email: invite.email,
      password,
      title: "Portal contact",
      scopeRole: "hr_director" satisfies BusinessScopeRole,
      orgName: invite.orgName,
      existingOrgId: invite.recordId,
    });
    if (result.ok) return { ok: true };
    if (result.error.includes("already exists")) {
      return grantPortalPassword("business", invite.email, password, invite.recordId);
    }
    return result;
  }
  if (invite.kind === "vendor") {
    const result = registerVendorUser({
      firstName,
      lastName,
      email: invite.email,
      password,
      credentials: "",
      vendorOrgName: invite.orgName,
      vendorType: "crp" satisfies VendorType,
      existingOrgId: invite.recordId,
    });
    if (result.ok) return { ok: true };
    if (result.error.includes("already exists")) {
      return grantPortalPassword("vendor", invite.email, password, invite.recordId);
    }
    return result;
  }
  const result = registerPartnerUser({
    firstName,
    lastName,
    email: invite.email,
    password,
    title: "Portal contact",
    partnerOrgName: invite.orgName,
    partnerOrgType: "small-employer" satisfies PartnerOrgType,
    participatesInCustomizedEmployment: false,
    existingOrgId: invite.recordId,
  });
  if (result.ok) return { ok: true };
  if (result.error.includes("already exists")) {
    return grantPortalPassword("partner", invite.email, password, invite.recordId);
  }
  return result;
}
