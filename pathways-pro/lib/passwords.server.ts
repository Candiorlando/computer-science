// Server-only password checks. Do not import this file from a client component.
import { scryptSync, timingSafeEqual } from "node:crypto";
import {
  DEMO_ACCESS_ENABLED,
  DEMO_ACCOUNT_EMAILS,
  DEMO_INVITE_ONLY_MESSAGE,
  MASTER_ADMIN_EMAIL,
  isPublicDemoAccount,
} from "./demo-access";
import {
  MASTER_PASSWORD_HASH_HEX,
  MASTER_PASSWORD_SALT_HEX,
} from "./master-password.server";

if (typeof window !== "undefined") {
  throw new Error("passwords.server.ts must not load in the browser");
}

// Plaintext demo passwords stay on the server so they can be restored with
// DEMO_ACCESS_ENABLED. They are not consulted while that flag is false.
const DEMO_PASSWORDS: Record<string, string> = {
  "tenantadmin.chicagometro@pathwayspro.app": "TenantAdmin1!",
  "counselor.chicagometro@pathwayspro.app": "TenantUser1!",
  "tenantadmin.lakeshore@pathwayspro.app": "TenantAdmin1!",
  "candace.metcalf@pathwayspro.app": "CRC2026!",
  "demo.counselor@pathwayspro.app": "demo1234",
  "demo.vrspecialist@pathwayspro.app": "demo1234",
  "counselor.demo1@pathwayspro.app": "DemoCounselor1!",
  "counselor.demo2@pathwayspro.app": "DemoCounselor2!",
  "crc.counselor@pathwayspro.app": "CRCdemo2026!",
  "client.chicagometro@pathwayspro.app": "TenantClient1!",
  "client.lakeshore@pathwayspro.app": "TenantClient1!",
  "jordan.hayes@vr.client": "client1234",
  "priya.sharma@vr.client": "client1234",
  "marcus.thomas@vr.client": "client1234",
  "diana.reyes@vr.client": "client1234",
  "leon.washington@vr.client": "client1234",
  "demo.client@pathwayspro.app": "demo1234",
  "demo.student@pathwayspro.app": "demo1234",
  "demo.entrepreneur@pathwayspro.app": "demo1234",
  "client.jobseeker@pathwayspro.app": "ClientA2026!",
  "client.student@pathwayspro.app": "ClientB2026!",
  "client.entrepreneur@pathwayspro.app": "ClientC2026!",
  "hr.metrofoods@pathwayspro.app": "TenantBiz1!",
  "aisha.hassan@acmelogistics.com": "demo1234",
  "j.fontaine@meridianclaims.com": "demo1234",
  "business.smallco@pathwayspro.app": "BizDemo1!",
  "business.corporate@pathwayspro.app": "BizDemo2!",
  "business.nonprofit@pathwayspro.app": "BizDemo3!",
  "damon.r@vocconnections.org": "demo1234",
  "p.osei@piedmontforensic.com": "demo1234",
  "intake@abilitybridge-at.com": "demo1234",
  "training@cornerstoneworkforce.org": "demo1234",
  "vendor.atprovider@pathwayspro.app": "VendorDemo1!",
  "vendor.training@pathwayspro.app": "VendorDemo2!",
  "vendor.accessibility@pathwayspro.app": "VendorDemo3!",
  "jana.weber@northbranchcafe.com": "demo1234",
  "outreach@chicagolibraries.org": "demo1234",
  "partner.community@pathwayspro.app": "PartnerDemo1!",
  "partner.supported@pathwayspro.app": "PartnerDemo2!",
  "partner.internships@pathwayspro.app": "PartnerDemo3!",
};

function masterPasswordMatches(password: string): boolean {
  const salt = Buffer.from(MASTER_PASSWORD_SALT_HEX, "hex");
  const expected = Buffer.from(MASTER_PASSWORD_HASH_HEX, "hex");
  const actual = scryptSync(password, salt, expected.length);
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

export function demoPasswordMatches(email: string, password: string): boolean {
  const key = email.toLowerCase().trim();
  if (key === MASTER_ADMIN_EMAIL) return masterPasswordMatches(password);
  if (!DEMO_ACCESS_ENABLED) return false;
  const expected = DEMO_PASSWORDS[key];
  if (expected === undefined || expected.length !== password.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(password));
}

export function isDemoAccount(email: string): boolean {
  const key = email.toLowerCase().trim();
  if (key === MASTER_ADMIN_EMAIL) return true;
  return Object.prototype.hasOwnProperty.call(DEMO_PASSWORDS, key);
}

export function listedDemoEmails(): string[] {
  return Object.keys(DEMO_PASSWORDS);
}

export type LoginDecision =
  | { kind: "accept"; email: string }
  | { kind: "reject"; status: number; error: string };

export function evaluateLogin(
  body: { email?: string; password?: string; demoEmail?: string } | null,
): LoginDecision {
  if (!body) return { kind: "reject", status: 400, error: "Sign in failed." };

  if (body.demoEmail) {
    const email = body.demoEmail.toLowerCase().trim();
    if (!DEMO_ACCESS_ENABLED) {
      return { kind: "reject", status: 403, error: DEMO_INVITE_ONLY_MESSAGE };
    }
    if (!isDemoAccount(email)) {
      return { kind: "reject", status: 401, error: "Unknown demo account." };
    }
    return { kind: "accept", email };
  }

  const email = (body.email ?? "").toLowerCase().trim();
  const password = body.password ?? "";
  if (!email || !password) {
    return { kind: "reject", status: 401, error: "Invalid email or password." };
  }
  if (!DEMO_ACCESS_ENABLED && isPublicDemoAccount(email)) {
    return { kind: "reject", status: 403, error: DEMO_INVITE_ONLY_MESSAGE };
  }
  if (!demoPasswordMatches(email, password) || !isDemoAccount(email)) {
    return { kind: "reject", status: 401, error: "Invalid email or password." };
  }
  return { kind: "accept", email };
}

export function demoRosterMatchesFlagList(): boolean {
  const listed = new Set(listedDemoEmails());
  return (
    DEMO_ACCOUNT_EMAILS.length === listed.size &&
    DEMO_ACCOUNT_EMAILS.every((email) => listed.has(email))
  );
}
