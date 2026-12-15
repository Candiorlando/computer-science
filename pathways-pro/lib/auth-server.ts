import { createHash, randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";

export const SESSION_COOKIE = "pp_session";
const FAIL_WINDOW_MS = 15 * 60 * 1000;
const FAIL_LIMIT = 8;
const SESSION_MS = 12 * 60 * 60 * 1000;
export const DEMO_MS = 14 * 24 * 60 * 60 * 1000;

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function tooManyFailures(recentFailures: number): boolean {
  return recentFailures >= FAIL_LIMIT;
}

export function sessionCookie(token: string, expires: Date) {
  return {
    name: SESSION_COOKIE,
    value: token,
    options: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax" as const,
      path: "/",
      expires,
    },
  };
}

export type PublicSession = {
  id: string;
  email: string;
  name: string;
  role: "counselor";
  platformAccess?: "SUPER_ADMIN";
  tenantId?: string;
  demoExpiresAt?: string;
  password: "";
  credentials: string;
  office: string;
  agency: string;
  employeeId: string;
  clientKeys: string[];
};

function publicUser(user: {
  id: string;
  email: string;
  name: string;
  platformAccess: "SUPER_ADMIN" | "USER";
  demoExpiresAt: Date | null;
}, tenantId?: string): PublicSession {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: "counselor",
    platformAccess: user.platformAccess === "SUPER_ADMIN" ? "SUPER_ADMIN" : undefined,
    tenantId,
    demoExpiresAt: user.demoExpiresAt?.toISOString(),
    password: "",
    credentials: user.platformAccess === "SUPER_ADMIN" ? "Master Admin" : "Demo counselor",
    office: "",
    agency: user.platformAccess === "SUPER_ADMIN" ? "Pathways Pro" : "Demo",
    employeeId: "",
    clientKeys: [],
  };
}

async function tenantIdFor(userId: string): Promise<string | undefined> {
  const membership = await prisma.tenantMembership.findFirst({ where: { userId } });
  return membership?.tenantId;
}

export async function readSession(rawToken: string | undefined) {
  if (!rawToken) return null;
  const row = await prisma.session.findUnique({
    where: { sessionToken: hashToken(rawToken) },
    include: { user: true },
  });
  if (!row || row.expires < new Date()) return null;
  const user = row.user;
  if (user.demoRevokedAt) return null;
  if (user.demoExpiresAt && user.demoExpiresAt < new Date()) return null;
  const tenantId = await tenantIdFor(user.id);
  return publicUser(user, tenantId);
}

export async function loginWithPassword(email: string, password: string) {
  const key = email.toLowerCase().trim();
  const since = new Date(Date.now() - FAIL_WINDOW_MS);
  const failures = await prisma.loginAttempt.count({
    where: { email: key, success: false, createdAt: { gte: since } },
  });
  if (tooManyFailures(failures)) return { error: "rate-limited" as const };
  await ensureMasterAdmin();
  const user = await prisma.user.findUnique({ where: { email: key } });
  const matches = !!user?.hashedPassword && await bcrypt.compare(password, user.hashedPassword);
  await prisma.loginAttempt.create({ data: { email: key, success: matches } });
  if (!matches || !user) return { error: "invalid" as const };
  if (user.demoRevokedAt) return { error: "revoked" as const };
  if (user.demoExpiresAt && user.demoExpiresAt < new Date()) return { error: "expired" as const };
  const raw = randomBytes(32).toString("hex");
  const cap = new Date(Date.now() + SESSION_MS);
  const expires = user.demoExpiresAt && user.demoExpiresAt < cap ? user.demoExpiresAt : cap;
  await prisma.session.create({
    data: { sessionToken: hashToken(raw), userId: user.id, expires },
  });
  await prisma.auditLog.create({
    data: { userId: user.id, action: "login", resource: "session" },
  });
  const tenantId = await tenantIdFor(user.id);
  return { token: raw, expires, user: publicUser(user, tenantId) };
}

export async function logout(rawToken: string | undefined) {
  if (!rawToken) return;
  await prisma.session.deleteMany({ where: { sessionToken: hashToken(rawToken) } });
}

async function ensureMasterAdmin() {
  const email = process.env.MASTER_ADMIN_EMAIL?.toLowerCase().trim();
  const password = process.env.MASTER_ADMIN_PASSWORD;
  if (!email || !password) return;
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing?.hashedPassword) return;
  const hashedPassword = await bcrypt.hash(password, 12);
  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: { hashedPassword, platformAccess: "SUPER_ADMIN" },
    });
    return;
  }
  await prisma.user.create({
    data: {
      email,
      name: process.env.MASTER_ADMIN_NAME?.trim() || "Master Admin",
      hashedPassword,
      activeRole: "COUNSELOR",
      platformAccess: "SUPER_ADMIN",
    },
  });
}

export async function requestPasswordReset(email: string) {
  const key = email.toLowerCase().trim();
  const user = await prisma.user.findUnique({ where: { email: key } });
  if (!user) return { ok: true as const };
  const raw = randomBytes(24).toString("hex");
  await prisma.passwordResetToken.create({
    data: {
      email: key,
      tokenHash: hashToken(raw),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });
  await prisma.outboundMessage.create({
    data: {
      toEmail: key,
      subject: "Reset your Pathways Pro password",
      body: "A reset was requested. Email sending is not configured, so this message was stored and not delivered.",
      status: "not-sent",
    },
  });
  return { ok: true as const };
}

export async function confirmPasswordReset(token: string, password: string) {
  if (password.length < 10) return { error: "Use at least 10 characters." as const };
  const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!row || row.usedAt || row.expiresAt < new Date()) return { error: "This reset link is not valid." as const };
  const user = await prisma.user.findUnique({ where: { email: row.email } });
  if (!user) return { error: "This reset link is not valid." as const };
  await prisma.user.update({
    where: { id: user.id },
    data: { hashedPassword: await bcrypt.hash(password, 12) },
  });
  await prisma.passwordResetToken.update({ where: { id: row.id }, data: { usedAt: new Date() } });
  await prisma.session.deleteMany({ where: { userId: user.id } });
  return { ok: true as const };
}
