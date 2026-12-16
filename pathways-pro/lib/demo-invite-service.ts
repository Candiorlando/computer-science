import { MASTER_ADMIN_EMAIL, isPublicDemoAccount } from "./demo-access";
import {
  DEMO_ACCESS_DAYS_DEFAULT,
  DEMO_ENDED_MESSAGE,
  DEMO_EXTEND_DAYS,
  DEMO_INVITE_UNCLAIMED_DAYS,
  DEMO_NO_PUBLIC_SIGNUP,
  DEMO_REVOKED_MESSAGE,
  addDays,
  demoClaimPath,
  displayStatus,
  draftDemoMessage,
  sampleCasesFor,
  toListItem,
  validateDemoInviteInput,
  type DemoAccountRow,
  type DemoInviteInput,
  type DemoInviteListItem,
  type DemoInviteRow,
  type DemoSampleRow,
} from "./demo-invites";
import type { CounselorUser } from "./users";

export interface DemoInviteRepo {
  emailTaken(email: string, now: number): Promise<boolean>;
  insertBundle(input: { invite: DemoInviteRow; samples: DemoSampleRow[] }): Promise<void>;
  getInvite(id: string): Promise<DemoInviteRow | null>;
  list(): Promise<Array<{ invite: DemoInviteRow; account: DemoAccountRow | null }>>;
  claim(inviteId: string, account: DemoAccountRow, nowIso: string): Promise<"claimed" | "not-pending">;
  revoke(inviteId: string, nowIso: string): Promise<boolean>;
  extend(inviteId: string, now: number, days: number): Promise<"extended" | "revoked" | "missing">;
  getAccountByEmail(email: string): Promise<DemoAccountRow | null>;
  samplesForTenant(tenantId: string): Promise<DemoSampleRow[]>;
}

export interface DemoInviteDeps {
  repo: DemoInviteRepo;
  now: () => number;
  signToken: (payload: { purpose: "demo-invite"; id: string; email: string; nonce: string }) => string;
  readToken: (token: string) => { purpose: "demo-invite"; id: string; email: string; nonce: string } | null;
  nonceMatches: (nonce: string, nonceHash: string) => boolean;
  hashNonce: (nonce: string) => string;
  newId: () => string;
  newNonce: () => string;
  hashPassword: (password: string) => { saltHex: string; hashHex: string };
  verifyPassword: (password: string, saltHex: string, hashHex: string) => boolean;
}

export type DemoService = ReturnType<typeof createDemoInviteService>;

function blockedEmail(email: string): string | null {
  if (email === MASTER_ADMIN_EMAIL || isPublicDemoAccount(email)) {
    return "This address cannot be used for a demo invitation.";
  }
  return null;
}

function counselorFor(account: DemoAccountRow): CounselorUser {
  return {
    email: account.email,
    password: "",
    name: account.contactName,
    credentials: account.accessRole === "TENANT_ADMIN" ? "Tenant Administrator · Demo" : "Counselor · Demo",
    office: "Demo workspace",
    agency: account.organizationName,
    employeeId: "DEMO",
    role: "counselor",
    clientKeys: [],
    tenantId: account.tenantId,
    tenantRole: account.accessRole,
    demoAccess: {
      tenantId: account.tenantId,
      organizationName: account.organizationName,
      tenantType: account.tenantType,
      accessRole: account.accessRole,
      accessExpiresAt: account.accessExpiresAt,
    },
  };
}

export function createDemoInviteService(deps: DemoInviteDeps) {
  async function createDemoInvite(input: DemoInviteInput) {
    const parsed = validateDemoInviteInput(input);
    if (!parsed.ok) return parsed;
    const blocked = blockedEmail(parsed.value.email);
    if (blocked) return { ok: false as const, error: blocked };
    const now = deps.now();
    if (await deps.repo.emailTaken(parsed.value.email, now)) {
      return { ok: false as const, error: "This email already has a pending or active demo." };
    }
    const id = deps.newId();
    const tenantId = `demo-tenant-${id}`;
    const nonce = deps.newNonce();
    const invite: DemoInviteRow = {
      id,
      organizationName: parsed.value.organizationName,
      contactName: parsed.value.contactName,
      email: parsed.value.email,
      tenantType: parsed.value.tenantType,
      accessRole: parsed.value.accessRole,
      accessDays: parsed.value.accessDays,
      status: "pending",
      inviteExpiresAt: new Date(addDays(now, DEMO_INVITE_UNCLAIMED_DAYS)).toISOString(),
      createdAt: new Date(now).toISOString(),
      nonceHash: deps.hashNonce(nonce),
      tenantId,
    };
    await deps.repo.insertBundle({
      invite,
      samples: sampleCasesFor(invite.tenantType, tenantId),
    });
    const token = deps.signToken({ purpose: "demo-invite", id, email: invite.email, nonce });
    const claimUrl = demoClaimPath(token);
    return {
      ok: true as const,
      emailSent: false as const,
      invite: toListItem(invite, null, now),
      token,
      claimUrl,
      draft: draftDemoMessage(invite, claimUrl),
    };
  }

  async function claimDemoInvite(input: { token?: string; email?: string; password?: string }) {
    const token = (input.token ?? "").trim();
    if (!token) return { ok: false as const, error: DEMO_NO_PUBLIC_SIGNUP };
    const payload = deps.readToken(token);
    if (!payload) return { ok: false as const, error: "This invitation is not valid." };
    const email = (input.email ?? "").trim().toLowerCase();
    if (!email || email !== payload.email) {
      return { ok: false as const, error: "This invitation is for a different email address." };
    }
    const password = input.password ?? "";
    if (password.length < 8) return { ok: false as const, error: "Password must be at least 8 characters." };
    const invite = await deps.repo.getInvite(payload.id);
    if (!invite || !deps.nonceMatches(payload.nonce, invite.nonceHash)) {
      return { ok: false as const, error: "This invitation is not valid." };
    }
    if (invite.email !== email) {
      return { ok: false as const, error: "This invitation is for a different email address." };
    }
    const now = deps.now();
    if (invite.status === "revoked" || invite.revokedAt) {
      return { ok: false as const, error: DEMO_REVOKED_MESSAGE };
    }
    if (invite.status === "claimed") {
      return { ok: false as const, error: "This invitation has already been used." };
    }
    if (Date.parse(invite.inviteExpiresAt) <= now) {
      return { ok: false as const, error: "This invitation has expired." };
    }
    const hashed = deps.hashPassword(password);
    const account: DemoAccountRow = {
      id: `demo-acct-${invite.id}`,
      email: invite.email,
      contactName: invite.contactName,
      organizationName: invite.organizationName,
      tenantType: invite.tenantType,
      accessRole: invite.accessRole,
      passwordSaltHex: hashed.saltHex,
      passwordHashHex: hashed.hashHex,
      accessExpiresAt: new Date(addDays(now, invite.accessDays)).toISOString(),
      status: "active",
      inviteId: invite.id,
      tenantId: invite.tenantId,
    };
    const claimed = await deps.repo.claim(invite.id, account, new Date(now).toISOString());
    if (claimed !== "claimed") {
      return { ok: false as const, error: "This invitation has already been used." };
    }
    return { ok: true as const, user: counselorFor(account) };
  }

  async function lookupDemoInvite(token: string) {
    const payload = deps.readToken(token);
    if (!payload) return { ok: false as const, status: 404, error: "This invitation is not valid." };
    const invite = await deps.repo.getInvite(payload.id);
    if (!invite || !deps.nonceMatches(payload.nonce, invite.nonceHash) || invite.email !== payload.email) {
      return { ok: false as const, status: 404, error: "This invitation is not valid." };
    }
    const now = deps.now();
    const view = displayStatus(invite, null, now);
    if (invite.status === "revoked" || invite.revokedAt) {
      return { ok: false as const, status: 410, error: DEMO_REVOKED_MESSAGE };
    }
    if (invite.status === "claimed") {
      return { ok: false as const, status: 410, error: "This invitation has already been used." };
    }
    if (view.displayStatus === "expired") {
      return { ok: false as const, status: 410, error: "This invitation has expired." };
    }
    return {
      ok: true as const,
      kind: "demo-invite" as const,
      invite: {
        email: invite.email,
        organizationName: invite.organizationName,
        contactName: invite.contactName,
        tenantTypeLabel: toListItem(invite, null, now).tenantTypeLabel,
        accessRoleLabel: toListItem(invite, null, now).accessRoleLabel,
        accessDays: invite.accessDays,
        inviteExpiresAt: invite.inviteExpiresAt,
      },
    };
  }

  async function listDemoInvites(): Promise<DemoInviteListItem[]> {
    const now = deps.now();
    const rows = await deps.repo.list();
    return rows.map((row) => toListItem(row.invite, row.account, now));
  }

  async function revokeDemoInvite(id: string) {
    const ok = await deps.repo.revoke(id, new Date(deps.now()).toISOString());
    if (!ok) return { ok: false as const, error: "That demo invite was not found." };
    return { ok: true as const };
  }

  async function extendDemoInvite(id: string) {
    const result = await deps.repo.extend(id, deps.now(), DEMO_EXTEND_DAYS);
    if (result === "missing") return { ok: false as const, error: "That demo invite was not found." };
    if (result === "revoked") return { ok: false as const, error: "Revoked demos stay closed. Create a new invite." };
    return { ok: true as const };
  }

  async function authorizeDemoLogin(email: string, password: string) {
    const key = email.trim().toLowerCase();
    const account = await deps.repo.getAccountByEmail(key);
    if (!account) return { kind: "absent" as const };
    if (!deps.verifyPassword(password, account.passwordSaltHex, account.passwordHashHex)) {
      return { kind: "invalid" as const };
    }
    const now = deps.now();
    if (account.status === "revoked") return { kind: "ended" as const, error: DEMO_REVOKED_MESSAGE };
    if (account.status === "expired" || Date.parse(account.accessExpiresAt) <= now) {
      return { kind: "ended" as const, error: DEMO_ENDED_MESSAGE };
    }
    return { kind: "accept" as const, user: counselorFor(account) };
  }

  async function authorizeDemoRequest(email: string) {
    const account = await deps.repo.getAccountByEmail(email.trim().toLowerCase());
    if (!account) return { allow: false as const, error: DEMO_ENDED_MESSAGE };
    if (account.status === "revoked") return { allow: false as const, error: DEMO_REVOKED_MESSAGE };
    if (account.status === "expired" || Date.parse(account.accessExpiresAt) <= deps.now()) {
      return { allow: false as const, error: DEMO_ENDED_MESSAGE };
    }
    return { allow: true as const, account };
  }

  async function sampleWorkspace(email: string) {
    const decision = await authorizeDemoRequest(email);
    if (!decision.allow) return decision;
    const samples = await deps.repo.samplesForTenant(decision.account.tenantId);
    return {
      allow: true as const,
      organizationName: decision.account.organizationName,
      tenantType: decision.account.tenantType,
      accessExpiresAt: decision.account.accessExpiresAt,
      samples: samples.map((row) => ({
        displayName: row.displayName,
        caseNumber: row.caseNumber,
        summary: row.summary,
      })),
    };
  }

  return {
    createDemoInvite,
    claimDemoInvite,
    lookupDemoInvite,
    listDemoInvites,
    revokeDemoInvite,
    extendDemoInvite,
    authorizeDemoLogin,
    authorizeDemoRequest,
    sampleWorkspace,
    defaultAccessDays: DEMO_ACCESS_DAYS_DEFAULT,
  };
}
