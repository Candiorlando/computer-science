import { DEMO_INVITE_DDL } from "./demo-invite-ddl";
import {
  DEMO_EXTEND_DAYS,
  addDays,
  isDatabaseUnavailableMessage,
  type DemoAccountRow,
  type DemoInviteRow,
  type DemoSampleRow,
} from "./demo-invites";
import { createDemoInviteService, type DemoInviteRepo } from "./demo-invite-service";
import { hashDemoPassword, verifyDemoPassword } from "./demo-password.server";
import {
  demoNonceMatches,
  demoSigningMaterial,
  hashDemoNonce,
  newDemoNonce,
  readDemoInviteToken,
  signDemoInviteToken,
} from "./demo-invite-token.server";
import { prisma } from "./prisma";
import { randomBytes } from "node:crypto";

let tablesReady: Promise<void> | null = null;

export async function ensureDemoInviteTables(): Promise<void> {
  if (!demoSigningMaterial().persistent && process.env.NODE_ENV === "production") {
    throw new Error("DATABASE_URL is not set");
  }
  if (!process.env.DATABASE_URL) {
    throw new Error("Environment variable not found: DATABASE_URL");
  }
  if (!tablesReady) {
    tablesReady = (async () => {
      for (const statement of DEMO_INVITE_DDL) {
        await prisma.$executeRawUnsafe(statement);
      }
    })().catch((error) => {
      tablesReady = null;
      throw error;
    });
  }
  await tablesReady;
}

function inviteFromRow(row: {
  id: string;
  organizationName: string;
  contactName: string;
  email: string;
  tenantType: string;
  accessRole: string;
  accessDays: number;
  status: string;
  inviteExpiresAt: Date;
  claimedAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
  nonceHash: string;
  tenantId: string;
}): DemoInviteRow {
  return {
    id: row.id,
    organizationName: row.organizationName,
    contactName: row.contactName,
    email: row.email,
    tenantType: row.tenantType as DemoInviteRow["tenantType"],
    accessRole: row.accessRole as DemoInviteRow["accessRole"],
    accessDays: row.accessDays,
    status: row.status as DemoInviteRow["status"],
    inviteExpiresAt: row.inviteExpiresAt.toISOString(),
    claimedAt: row.claimedAt?.toISOString(),
    revokedAt: row.revokedAt?.toISOString(),
    createdAt: row.createdAt.toISOString(),
    nonceHash: row.nonceHash,
    tenantId: row.tenantId,
  };
}

function accountFromRow(row: {
  id: string;
  email: string;
  contactName: string;
  organizationName: string;
  tenantType: string;
  accessRole: string;
  passwordSaltHex: string;
  passwordHashHex: string;
  accessExpiresAt: Date;
  status: string;
  inviteId: string;
  tenantId: string;
}): DemoAccountRow {
  return {
    id: row.id,
    email: row.email,
    contactName: row.contactName,
    organizationName: row.organizationName,
    tenantType: row.tenantType as DemoAccountRow["tenantType"],
    accessRole: row.accessRole as DemoAccountRow["accessRole"],
    passwordSaltHex: row.passwordSaltHex,
    passwordHashHex: row.passwordHashHex,
    accessExpiresAt: row.accessExpiresAt.toISOString(),
    status: row.status as DemoAccountRow["status"],
    inviteId: row.inviteId,
    tenantId: row.tenantId,
  };
}

const repo: DemoInviteRepo = {
  async emailTaken(email, now) {
    const pending = await prisma.demoInvite.findFirst({
      where: { email, status: "pending", inviteExpiresAt: { gt: new Date(now) }, revokedAt: null },
      select: { id: true },
    });
    if (pending) return true;
    const account = await prisma.demoAccount.findUnique({ where: { email }, select: { status: true, accessExpiresAt: true } });
    if (!account) return false;
    if (account.status === "revoked") return false;
    if (account.status === "expired" || account.accessExpiresAt.getTime() <= now) return false;
    return true;
  },
  async insertBundle({ invite, samples }) {
    await prisma.$transaction([
      prisma.demoTenant.create({
        data: {
          id: invite.tenantId,
          name: invite.organizationName,
          tenantType: invite.tenantType,
          createdAt: new Date(invite.createdAt),
        },
      }),
      prisma.demoInvite.create({
        data: {
          id: invite.id,
          organizationName: invite.organizationName,
          contactName: invite.contactName,
          email: invite.email,
          tenantType: invite.tenantType,
          accessRole: invite.accessRole,
          accessDays: invite.accessDays,
          status: invite.status,
          inviteExpiresAt: new Date(invite.inviteExpiresAt),
          createdAt: new Date(invite.createdAt),
          nonceHash: invite.nonceHash,
          tenantId: invite.tenantId,
        },
      }),
      prisma.demoSampleCase.createMany({
        data: samples.map((sample) => ({
          id: sample.id,
          tenantId: sample.tenantId,
          displayName: sample.displayName,
          caseNumber: sample.caseNumber,
          summary: sample.summary,
        })),
      }),
    ]);
  },
  async getInvite(id) {
    const row = await prisma.demoInvite.findUnique({ where: { id } });
    return row ? inviteFromRow(row) : null;
  },
  async list() {
    const rows = await prisma.demoInvite.findMany({
      orderBy: { createdAt: "desc" },
      include: { account: true },
    });
    return rows.map((row) => ({
      invite: inviteFromRow(row),
      account: row.account ? accountFromRow(row.account) : null,
    }));
  },
  async claim(inviteId, account, nowIso) {
    try {
      await prisma.$transaction(async (tx) => {
        const updated = await tx.demoInvite.updateMany({
          where: {
            id: inviteId,
            status: "pending",
            revokedAt: null,
            inviteExpiresAt: { gt: new Date(nowIso) },
          },
          data: { status: "claimed", claimedAt: new Date(nowIso) },
        });
        if (updated.count !== 1) throw new Error("NOT_PENDING");
        await tx.demoAccount.deleteMany({
          where: {
            email: account.email,
            OR: [
              { status: { in: ["revoked", "expired"] } },
              { accessExpiresAt: { lte: new Date(nowIso) } },
            ],
          },
        });
        await tx.demoAccount.create({
          data: {
            id: account.id,
            email: account.email,
            contactName: account.contactName,
            organizationName: account.organizationName,
            tenantType: account.tenantType,
            accessRole: account.accessRole,
            passwordSaltHex: account.passwordSaltHex,
            passwordHashHex: account.passwordHashHex,
            accessExpiresAt: new Date(account.accessExpiresAt),
            status: account.status,
            inviteId: account.inviteId,
            tenantId: account.tenantId,
            createdAt: new Date(nowIso),
          },
        });
      });
      return "claimed";
    } catch (error) {
      if (error instanceof Error && error.message === "NOT_PENDING") return "not-pending";
      throw error;
    }
  },
  async revoke(inviteId, nowIso) {
    const existing = await prisma.demoInvite.findUnique({ where: { id: inviteId }, select: { id: true } });
    if (!existing) return false;
    await prisma.$transaction([
      prisma.demoInvite.update({
        where: { id: inviteId },
        data: { status: "revoked", revokedAt: new Date(nowIso) },
      }),
      prisma.demoAccount.updateMany({
        where: { inviteId },
        data: { status: "revoked" },
      }),
    ]);
    return true;
  },
  async extend(inviteId, now, days) {
    const invite = await prisma.demoInvite.findUnique({ where: { id: inviteId }, include: { account: true } });
    if (!invite) return "missing";
    if (invite.status === "revoked" || invite.revokedAt) return "revoked";
    if (invite.account && invite.account.status === "revoked") return "revoked";
    const extra = days || DEMO_EXTEND_DAYS;
    if (!invite.account || invite.status !== "claimed") {
      const base = Math.max(now, invite.inviteExpiresAt.getTime());
      await prisma.demoInvite.update({
        where: { id: inviteId },
        data: { status: "pending", inviteExpiresAt: new Date(addDays(base, extra)), revokedAt: null },
      });
      return "extended";
    }
    const base = Math.max(now, invite.account.accessExpiresAt.getTime());
    await prisma.demoAccount.update({
      where: { id: invite.account.id },
      data: { status: "active", accessExpiresAt: new Date(addDays(base, extra)) },
    });
    return "extended";
  },
  async getAccountByEmail(email) {
    const row = await prisma.demoAccount.findUnique({ where: { email } });
    return row ? accountFromRow(row) : null;
  },
  async samplesForTenant(tenantId) {
    const rows = await prisma.demoSampleCase.findMany({
      where: { tenantId },
      orderBy: { caseNumber: "asc" },
    });
    return rows.map((row): DemoSampleRow => ({
      id: row.id,
      tenantId: row.tenantId,
      displayName: row.displayName,
      caseNumber: row.caseNumber,
      summary: row.summary,
    }));
  },
};

export async function demoInviteService() {
  await ensureDemoInviteTables();
  return createDemoInviteService({
    repo,
    now: () => Date.now(),
    signToken: signDemoInviteToken,
    readToken: readDemoInviteToken,
    nonceMatches: demoNonceMatches,
    hashNonce: hashDemoNonce,
    newId: () => randomBytes(16).toString("hex"),
    newNonce: newDemoNonce,
    hashPassword: hashDemoPassword,
    verifyPassword: verifyDemoPassword,
  });
}

export function databaseFailure(error: unknown): boolean {
  return isDatabaseUnavailableMessage(error);
}
