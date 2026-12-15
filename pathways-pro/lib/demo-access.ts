import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { DEMO_MS } from "./auth-server";
import { prisma } from "./prisma";

export async function approveDemoRequest(requestId: string, adminUserId: string) {
  const request = await prisma.demoRequest.findUnique({ where: { id: requestId } });
  if (!request || request.status !== "pending") return { error: "That request is not pending." as const };
  const role = await prisma.rbacRole.upsert({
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
  const slug = `demo-${request.id.slice(-8).toLowerCase()}`;
  const tenant = await prisma.tenant.create({
    data: {
      name: `${request.organization} demo`,
      slug,
      tenantType: "INDIVIDUAL_COUNSELOR",
      contractMaxCounselors: 1,
      contractMaxActiveCases: 5,
    },
  });
  const temporaryPassword = randomBytes(9).toString("base64url");
  const expiresAt = new Date(Date.now() + DEMO_MS);
  const user = await prisma.user.create({
    data: {
      email: request.email.toLowerCase(),
      name: request.name,
      hashedPassword: await bcrypt.hash(temporaryPassword, 12),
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
  await prisma.demoRequest.update({
    where: { id: request.id },
    data: { status: "approved", userId: user.id, tenantId: tenant.id, expiresAt },
  });
  await prisma.auditLog.create({
    data: { userId: adminUserId, tenantId: tenant.id, action: "demo-approve", resource: `demo-request:${request.id}` },
  });
  return { ok: true as const, email: user.email, expiresAt, temporaryPassword };
}

export async function revokeDemoRequest(requestId: string, adminUserId: string) {
  const request = await prisma.demoRequest.findUnique({ where: { id: requestId } });
  if (!request) return { error: "Request not found." as const };
  const now = new Date();
  await prisma.demoRequest.update({
    where: { id: request.id },
    data: { status: "revoked", revokedAt: now },
  });
  if (request.userId) {
    await prisma.user.update({ where: { id: request.userId }, data: { demoRevokedAt: now } });
    await prisma.session.deleteMany({ where: { userId: request.userId } });
  }
  await prisma.auditLog.create({
    data: { userId: adminUserId, action: "demo-revoke", resource: `demo-request:${request.id}` },
  });
  return { ok: true as const };
}
