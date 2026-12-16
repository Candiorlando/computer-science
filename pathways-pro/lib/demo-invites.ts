// Invite-only demo access. Creating an invite does not send email.
// The master admin copies the claim link and the draft message.

export const DEMO_ENDED_MESSAGE = "Your demo has ended.";
export const DEMO_REVOKED_MESSAGE = "This demo access has been revoked.";
export const DEMO_NO_PUBLIC_SIGNUP =
  "There is no public sign-up. Demo access is by invitation only.";
export const DEMO_DATABASE_UNAVAILABLE =
  "Demo invites need the production Postgres database. Set DATABASE_URL on the Vercel project (POSTGRES_PRISMA_URL or POSTGRES_URL is also accepted) so the DemoTenant, DemoInvite, DemoAccount, and DemoSampleCase tables can be created. Demo invites are not stored in this browser.";

export const DEMO_ACCESS_DAYS_DEFAULT = 10;
export const DEMO_INVITE_UNCLAIMED_DAYS = 7;
export const DEMO_EXTEND_DAYS = 10;

export const DEMO_TENANT_TYPES = [
  { value: "state", label: "State Client" },
  { value: "city", label: "City Client" },
  { value: "agency", label: "Agency Client" },
  { value: "individual", label: "Individual Counselor" },
  { value: "vocational-expert", label: "Vocational expert agency" },
] as const;

export const DEMO_ACCESS_LEVELS = [
  { value: "TENANT_ADMIN", label: "Tenant admin" },
  { value: "TENANT_USER", label: "Counselor" },
] as const;

export type DemoTenantType = (typeof DEMO_TENANT_TYPES)[number]["value"];
export type DemoAccessRole = (typeof DEMO_ACCESS_LEVELS)[number]["value"];
export type DemoInviteStatus = "pending" | "claimed" | "revoked" | "expired";
export type DemoAccountStatus = "active" | "revoked" | "expired";
export type DemoDisplayStatus = "pending" | "active" | "expired" | "revoked";

const TENANT_LABEL = new Map(DEMO_TENANT_TYPES.map((row) => [row.value, row.label]));
const ROLE_LABEL = new Map(DEMO_ACCESS_LEVELS.map((row) => [row.value, row.label]));

export function demoTenantLabel(value: string): string {
  return TENANT_LABEL.get(value as DemoTenantType) ?? value;
}

export function demoAccessLabel(value: string): string {
  return ROLE_LABEL.get(value as DemoAccessRole) ?? value;
}

export function isDemoTenantType(value: string): value is DemoTenantType {
  return TENANT_LABEL.has(value as DemoTenantType);
}

export function isDemoAccessRole(value: string): value is DemoAccessRole {
  return ROLE_LABEL.has(value as DemoAccessRole);
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function addDays(ms: number, days: number): number {
  return ms + days * DAY_MS;
}

export function daysLeft(expiresAtMs: number, now: number): number {
  return Math.max(1, Math.ceil((expiresAtMs - now) / DAY_MS));
}

export interface DemoInviteRow {
  id: string;
  organizationName: string;
  contactName: string;
  email: string;
  tenantType: DemoTenantType;
  accessRole: DemoAccessRole;
  accessDays: number;
  status: DemoInviteStatus;
  inviteExpiresAt: string;
  claimedAt?: string;
  revokedAt?: string;
  createdAt: string;
  nonceHash: string;
  tenantId: string;
}

export interface DemoAccountRow {
  id: string;
  email: string;
  contactName: string;
  organizationName: string;
  tenantType: DemoTenantType;
  accessRole: DemoAccessRole;
  passwordSaltHex: string;
  passwordHashHex: string;
  accessExpiresAt: string;
  status: DemoAccountStatus;
  inviteId: string;
  tenantId: string;
}

export interface DemoSampleRow {
  id: string;
  tenantId: string;
  displayName: string;
  caseNumber: string;
  summary: string;
}

export interface DemoInviteListItem {
  id: string;
  organizationName: string;
  contactName: string;
  email: string;
  tenantType: DemoTenantType;
  tenantTypeLabel: string;
  accessRole: DemoAccessRole;
  accessRoleLabel: string;
  accessDays: number;
  displayStatus: DemoDisplayStatus;
  daysLeft: number | null;
  inviteExpiresAt: string;
  accessExpiresAt: string | null;
  createdAt: string;
  claimedAt: string | null;
}

export function displayStatus(
  invite: Pick<DemoInviteRow, "status" | "inviteExpiresAt" | "revokedAt">,
  account: Pick<DemoAccountRow, "status" | "accessExpiresAt"> | null,
  now: number,
): { displayStatus: DemoDisplayStatus; daysLeft: number | null; accessExpiresAt: string | null } {
  if (invite.status === "revoked" || invite.revokedAt || account?.status === "revoked") {
    return { displayStatus: "revoked", daysLeft: null, accessExpiresAt: account?.accessExpiresAt ?? null };
  }
  if (!account || invite.status !== "claimed") {
    if (Date.parse(invite.inviteExpiresAt) <= now) {
      return { displayStatus: "expired", daysLeft: null, accessExpiresAt: null };
    }
    return { displayStatus: "pending", daysLeft: null, accessExpiresAt: null };
  }
  const expires = Date.parse(account.accessExpiresAt);
  if (account.status === "expired" || expires <= now) {
    return { displayStatus: "expired", daysLeft: null, accessExpiresAt: account.accessExpiresAt };
  }
  return {
    displayStatus: "active",
    daysLeft: daysLeft(expires, now),
    accessExpiresAt: account.accessExpiresAt,
  };
}

export function toListItem(
  invite: DemoInviteRow,
  account: DemoAccountRow | null,
  now: number,
): DemoInviteListItem {
  const view = displayStatus(invite, account, now);
  return {
    id: invite.id,
    organizationName: invite.organizationName,
    contactName: invite.contactName,
    email: invite.email,
    tenantType: invite.tenantType,
    tenantTypeLabel: demoTenantLabel(invite.tenantType),
    accessRole: invite.accessRole,
    accessRoleLabel: demoAccessLabel(invite.accessRole),
    accessDays: invite.accessDays,
    displayStatus: view.displayStatus,
    daysLeft: view.daysLeft,
    inviteExpiresAt: invite.inviteExpiresAt,
    accessExpiresAt: view.accessExpiresAt,
    createdAt: invite.createdAt,
    claimedAt: invite.claimedAt ?? null,
  };
}

export interface DemoInviteInput {
  organizationName?: string;
  contactName?: string;
  email?: string;
  tenantType?: string;
  accessRole?: string;
  accessDays?: number;
}

export function validateDemoInviteInput(
  input: DemoInviteInput,
): { ok: true; value: {
  organizationName: string;
  contactName: string;
  email: string;
  tenantType: DemoTenantType;
  accessRole: DemoAccessRole;
  accessDays: number;
} } | { ok: false; error: string } {
  const organizationName = (input.organizationName ?? "").trim();
  const contactName = (input.contactName ?? "").trim();
  const email = (input.email ?? "").trim().toLowerCase();
  const tenantType = (input.tenantType ?? "").trim();
  const accessRole = (input.accessRole ?? "").trim();
  const accessDays = input.accessDays ?? DEMO_ACCESS_DAYS_DEFAULT;
  if (!organizationName) return { ok: false, error: "Enter the organization name." };
  if (!contactName) return { ok: false, error: "Enter the contact name." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: "Enter the contact email." };
  }
  if (!isDemoTenantType(tenantType)) return { ok: false, error: "Choose a tenant type." };
  if (!isDemoAccessRole(accessRole)) return { ok: false, error: "Choose an access level." };
  if (!Number.isInteger(accessDays) || accessDays < 1 || accessDays > 90) {
    return { ok: false, error: "Access length must be a whole number of days from 1 to 90." };
  }
  return {
    ok: true,
    value: { organizationName, contactName, email, tenantType, accessRole, accessDays },
  };
}

export function sampleCasesFor(tenantType: DemoTenantType, tenantId: string): DemoSampleRow[] {
  if (tenantType === "vocational-expert") {
    return [
      {
        id: `${tenantId}-sample-1`,
        tenantId,
        displayName: "Sample Claimant A (fictional)",
        caseNumber: "VE-SAMPLE-1001",
        summary:
          "Fictional vocational expert sample. Hypothetical work history in light assembly. Not a real person, claim, or medical record.",
      },
      {
        id: `${tenantId}-sample-2`,
        tenantId,
        displayName: "Sample Claimant B (fictional)",
        caseNumber: "VE-SAMPLE-1002",
        summary:
          "Fictional vocational expert sample. Hypothetical skilled-trade work history. Not a real person, claim, or medical record.",
      },
    ];
  }
  return [
    {
      id: `${tenantId}-sample-1`,
      tenantId,
      displayName: "Sample Client A (fictional)",
      caseNumber: "VR-SAMPLE-2001",
      summary: "Fictional rehabilitation sample. Goal: office support. Not a real participant.",
    },
    {
      id: `${tenantId}-sample-2`,
      tenantId,
      displayName: "Sample Client B (fictional)",
      caseNumber: "VR-SAMPLE-2002",
      summary: "Fictional rehabilitation sample. Goal: short-term training. Not a real participant.",
    },
  ];
}

export function draftDemoMessage(input: {
  contactName: string;
  organizationName: string;
  email: string;
  tenantType: string;
  accessRole: string;
  accessDays: number;
}, claimUrl: string): string {
  return [
    `Hello ${input.contactName},`,
    "",
    `You are invited to a time-limited Pathways Pro demo for ${input.organizationName}.`,
    "This demo is invite-only. There is no public sign-up.",
    "",
    `Tenant type: ${demoTenantLabel(input.tenantType)}`,
    `Access level: ${demoAccessLabel(input.accessRole)}`,
    `Access length: ${input.accessDays} days after you claim this link.`,
    "",
    `Set your password with this link: ${claimUrl}`,
    "",
    `This invitation is pending until the link is used. It was not emailed automatically.`,
    `The link only works for ${input.email} and can be used once.`,
  ].join("\n");
}

export function demoClaimPath(token: string): string {
  return `/claim-account?token=${encodeURIComponent(token)}`;
}

export function isDatabaseUnavailableMessage(error: unknown): boolean {
  const message = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  return /DATABASE_URL|POSTGRES_URL|Environment variable not found|PrismaClientInitialization|Can't reach database|ECONNREFUSED|ENOTFOUND|Connection terminated|password authentication failed|timeout|ECONNRESET|Server has closed the connection|denied access|permission denied|SSL|self signed|no pg_hba/i.test(message);
}
