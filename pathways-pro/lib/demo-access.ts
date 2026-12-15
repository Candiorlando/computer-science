import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { DEMO_MS, hashToken } from "./auth-server";
import { prisma } from "./prisma";

const INVITE_MS = 48 * 60 * 60 * 1000;

async function demoRole() {
  return prisma.rbacRole.upsert({
    where: { id: "TENANT_USER" },
    update: {},
    create: {
      id: "TENANT_USER",
      scope: "TENANT",
      name: "Counselor",
      description: "Approved demo counselor",
      rank: 10,
    },
  });
}

export async function issueDemoInvite(requestId: string, adminUserId: string) {
  const request = await prisma.demoRequest.findUnique({ where: { id: requestId } });
  if (!request) return { error: "Request not found." as const };
  if (request.status === "revoked") return { error: "This demo was revoked." as const };
  if (request.expiresAt && request.expiresAt < new Date()) return { error: "This demo has expired." as const };

  let userId = request.userId;
  let tenantId = request.tenantId;
  let expiresAt = request.expiresAt ?? new Date(Date.now() + DEMO_MS);

  if (!userId) {
    const existing = await prisma.user.findUnique({ where: { email: request.email.toLowerCase() } });
    if (existing) return { error: "An account with that email already exists." as const };
    const role = await demoRole();
    const tenant = await prisma.tenant.create({
      data: {
        name: `${request.organization} demo`,
        slug: `demo-${request.id.slice(-8).toLowerCase()}`,
        tenantType: "INDIVIDUAL_COUNSELOR",
        contractMaxCounselors: 1,
        contractMaxActiveCases: 5,
      },
    });
    const user = await prisma.user.create({
      data: {
        email: request.email.toLowerCase(),
        name: request.name,
        hashedPassword: await bcrypt.hash(randomBytes(32).toString("hex"), 12),
        activeRole: "COUNSELOR",
        platformAccess: "USER",
        demoExpiresAt: expiresAt,
      },
    });
    await prisma.tenantMembership.create({
      data: { tenantId: tenant.id, userId: user.id, roleId: role.id },
    });
    await prisma.tenantClient.create({
      data: {
        tenantId: tenant.id,
        assignedCounselorId: user.id,
        firstName: "Sample",
        lastName: "Client",
        status: "INTAKE",
      },
    });
    userId = user.id;
    tenantId = tenant.id;
    await prisma.demoRequest.update({
      where: { id: request.id },
      data: { userId, tenantId, expiresAt },
    });
  }

  await prisma.demoInvite.updateMany({
    where: { requestId: request.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  const raw = randomBytes(32).toString("hex");
  const inviteExpires = new Date(Math.min(Date.now() + INVITE_MS, expiresAt.getTime()));
  await prisma.demoInvite.create({
    data: {
      requestId: request.id,
      email: request.email.toLowerCase(),
      tokenHash: hashToken(raw),
      expiresAt: inviteExpires,
    },
  });
  await prisma.auditLog.create({
    data: { userId: adminUserId, tenantId: tenantId ?? undefined, action: "demo-invite", resource: `demo-request:${request.id}` },
  });
  return { ok: true as const, email: request.email, name: request.name, organization: request.organization, expiresAt, token: raw };
}

export async function markInviteDelivery(requestId: string, sent: boolean) {
  await prisma.demoRequest.update({
    where: { id: requestId },
    data: { status: sent ? "sent" : "not-sent" },
  });
}

export async function acceptDemoInvite(token: string, password: string) {
  if (password.length < 10) return { error: "Use at least 10 characters." as const };
  const invite = await prisma.demoInvite.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!invite || invite.usedAt || invite.expiresAt < new Date()) return { error: "This invite link is not valid." as const };
  const request = await prisma.demoRequest.findUnique({ where: { id: invite.requestId } });
  if (!request?.userId || request.status === "revoked") return { error: "This invite link is not valid." as const };
  if (request.expiresAt && request.expiresAt < new Date()) return { error: "This demo has expired." as const };
  const hashedPassword = await bcrypt.hash(password, 12);
  const userId = request.userId;
  try {
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.demoInvite.updateMany({
        where: { id: invite.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      if (claimed.count !== 1) throw new Error("invite-used");
      await tx.user.update({ where: { id: userId }, data: { hashedPassword } });
      await tx.demoRequest.update({ where: { id: request.id }, data: { status: "accepted" } });
    });
  } catch (error) {
    if (error instanceof Error && error.message === "invite-used") {
      return { error: "This invite link is not valid." as const };
    }
    throw error;
  }
  return { ok: true as const, email: request.email };
}

export async function revokeDemoRequest(requestId: string, adminUserId: string) {
  const request = await prisma.demoRequest.findUnique({ where: { id: requestId } });
  if (!request) return { error: "Request not found." as const };
  const now = new Date();
  await prisma.demoRequest.update({
    where: { id: request.id },
    data: { status: "revoked", revokedAt: now },
  });
  await prisma.demoInvite.updateMany({ where: { requestId, usedAt: null }, data: { usedAt: now } });
  if (request.userId) {
    await prisma.user.update({ where: { id: request.userId }, data: { demoRevokedAt: now } });
    await prisma.session.deleteMany({ where: { userId: request.userId } });
  }
  await prisma.auditLog.create({
    data: { userId: adminUserId, action: "demo-revoke", resource: `demo-request:${request.id}` },
  });
  return { ok: true as const };
}
