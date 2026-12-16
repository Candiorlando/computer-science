import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// Signing key for demo claim links and the server session cookie.
// Prefer DEMO_INVITE_SECRET. Otherwise derive a key from the private
// database URL so a public fallback cannot forge a master-admin cookie.
// The plaintext token and the database URL are never stored or logged.

export interface DemoInviteTokenPayload {
  purpose: "demo-invite";
  id: string;
  email: string;
  nonce: string;
}

export interface DemoSessionPayload {
  v: 1;
  kind: "master" | "demo";
  email: string;
  exp: number;
}

export const DEMO_SESSION_COOKIE = "pp_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export function demoSigningMaterial(): { secret: string; persistent: boolean } {
  const dedicated = process.env.DEMO_INVITE_SECRET?.trim();
  if (dedicated) return { secret: dedicated, persistent: true };
  const material = process.env.DATABASE_URL || process.env.POSTGRES_PRISMA_URL || process.env.POSTGRES_URL;
  if (material) {
    const secret = createHash("sha256")
      .update("pathways-pro-demo-signing-v1")
      .update(material)
      .digest("hex");
    return { secret, persistent: true };
  }
  return { secret: "pathways-pro-demo-signing-dev", persistent: false };
}

function signBody(body: string): string {
  const sig = createHmac("sha256", demoSigningMaterial().secret).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function readBody(token: string): string | null {
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = createHmac("sha256", demoSigningMaterial().secret).update(body).digest("base64url");
  const left = Buffer.from(sig);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  return body;
}

export function newDemoNonce(): string {
  return randomBytes(32).toString("base64url");
}

export function hashDemoNonce(nonce: string): string {
  return createHash("sha256").update(nonce).digest("hex");
}

export function demoNonceMatches(nonce: string, nonceHash: string): boolean {
  const actual = Buffer.from(hashDemoNonce(nonce), "hex");
  let expected: Buffer;
  try {
    expected = Buffer.from(nonceHash, "hex");
  } catch {
    return false;
  }
  if (actual.length !== expected.length || expected.length === 0) return false;
  return timingSafeEqual(actual, expected);
}

export function signDemoInviteToken(payload: DemoInviteTokenPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return signBody(body);
}

export function readDemoInviteToken(token: string): DemoInviteTokenPayload | null {
  if (!token) return null;
  const body = readBody(token);
  if (!body) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as DemoInviteTokenPayload;
    if (payload?.purpose !== "demo-invite") return null;
    if (!payload.id || !payload.email || !payload.nonce) return null;
    return payload;
  } catch {
    return null;
  }
}

export function signDemoSession(payload: Omit<DemoSessionPayload, "v" | "exp"> & { exp?: number }): string {
  const full: DemoSessionPayload = {
    v: 1,
    kind: payload.kind,
    email: payload.email.toLowerCase().trim(),
    exp: payload.exp ?? Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
  };
  const body = Buffer.from(JSON.stringify(full)).toString("base64url");
  return signBody(body);
}

export function readDemoSession(token: string): DemoSessionPayload | null {
  const body = readBody(token);
  if (!body) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as DemoSessionPayload;
    if (payload?.v !== 1 || (payload.kind !== "master" && payload.kind !== "demo")) return null;
    if (!payload.email || typeof payload.exp !== "number" || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function readDemoSessionFromRequest(req: Request): DemoSessionPayload | null {
  const header = req.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    if (!trimmed.startsWith(`${DEMO_SESSION_COOKIE}=`)) continue;
    const raw = trimmed.slice(DEMO_SESSION_COOKIE.length + 1);
    try {
      return readDemoSession(decodeURIComponent(raw));
    } catch {
      return null;
    }
  }
  return null;
}

export function demoSessionCookie(token: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${DEMO_SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_MAX_AGE_SECONDS}${secure}`;
}

export function clearDemoSessionCookie(): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${DEMO_SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`;
}
