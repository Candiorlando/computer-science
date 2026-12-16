import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { DEMO_ACCESS_ENABLED } from "../lib/demo-access";
import { DEMO_INVITE_DDL } from "../lib/demo-invite-ddl";
import {
  DEMO_ENDED_MESSAGE,
  DEMO_NO_PUBLIC_SIGNUP,
  DEMO_REVOKED_MESSAGE,
} from "../lib/demo-invites";
import { createDemoInviteService, type DemoInviteRepo } from "../lib/demo-invite-service";
import { hashDemoPassword, verifyDemoPassword } from "../lib/demo-password.server";
import {
  demoNonceMatches,
  hashDemoNonce,
  readDemoInviteToken,
  signDemoInviteToken,
} from "../lib/demo-invite-token.server";
import {
  MASTER_PASSWORD_HASH_HEX,
  MASTER_PASSWORD_SALT_HEX,
} from "../lib/master-password.server";

process.env.DEMO_INVITE_SECRET = "test-demo-invite-secret";

const DAY = 24 * 60 * 60 * 1000;
const START = Date.parse("2026-12-16T12:00:00.000Z");

function memoryRepo(): DemoInviteRepo & {
  invites: Map<string, import("../lib/demo-invites").DemoInviteRow>;
  accounts: Map<string, import("../lib/demo-invites").DemoAccountRow>;
} {
  const invites = new Map<string, import("../lib/demo-invites").DemoInviteRow>();
  const accounts = new Map<string, import("../lib/demo-invites").DemoAccountRow>();
  const samples = new Map<string, import("../lib/demo-invites").DemoSampleRow[]>();
  return {
    invites,
    accounts,
    async emailTaken(email, now) {
      for (const invite of invites.values()) {
        if (invite.email === email && invite.status === "pending" && !invite.revokedAt && Date.parse(invite.inviteExpiresAt) > now) {
          return true;
        }
      }
      const account = accounts.get(email);
      if (!account || account.status === "revoked" || account.status === "expired") return false;
      return Date.parse(account.accessExpiresAt) > now;
    },
    async insertBundle({ invite, samples: rows }) {
      invites.set(invite.id, { ...invite });
      samples.set(invite.tenantId, rows);
    },
    async getInvite(id) {
      const row = invites.get(id);
      return row ? { ...row } : null;
    },
    async list() {
      return [...invites.values()].map((invite) => ({
        invite: { ...invite },
        account: [...accounts.values()].find((account) => account.inviteId === invite.id) ?? null,
      }));
    },
    async claim(inviteId, account, nowIso) {
      const invite = invites.get(inviteId);
      if (!invite || invite.status !== "pending" || invite.revokedAt) return "not-pending";
      if (Date.parse(invite.inviteExpiresAt) <= Date.parse(nowIso)) return "not-pending";
      invites.set(inviteId, { ...invite, status: "claimed", claimedAt: nowIso });
      accounts.set(account.email, { ...account });
      return "claimed";
    },
    async revoke(inviteId, nowIso) {
      const invite = invites.get(inviteId);
      if (!invite) return false;
      invites.set(inviteId, { ...invite, status: "revoked", revokedAt: nowIso });
      for (const [email, account] of accounts) {
        if (account.inviteId === inviteId) accounts.set(email, { ...account, status: "revoked" });
      }
      return true;
    },
    async extend(inviteId, now, days) {
      const invite = invites.get(inviteId);
      if (!invite) return "missing";
      if (invite.status === "revoked" || invite.revokedAt) return "revoked";
      const account = [...accounts.values()].find((row) => row.inviteId === inviteId) ?? null;
      if (account?.status === "revoked") return "revoked";
      if (!account || invite.status !== "claimed") {
        const base = Math.max(now, Date.parse(invite.inviteExpiresAt));
        invites.set(inviteId, {
          ...invite,
          status: "pending",
          inviteExpiresAt: new Date(base + days * DAY).toISOString(),
        });
        return "extended";
      }
      const base = Math.max(now, Date.parse(account.accessExpiresAt));
      accounts.set(account.email, {
        ...account,
        status: "active",
        accessExpiresAt: new Date(base + days * DAY).toISOString(),
      });
      return "extended";
    },
    async getAccountByEmail(email) {
      const row = accounts.get(email);
      return row ? { ...row } : null;
    },
    async samplesForTenant(tenantId) {
      return samples.get(tenantId) ?? [];
    },
  };
}

function harness() {
  let now = START;
  let ids = 0;
  const repo = memoryRepo();
  const service = createDemoInviteService({
    repo,
    now: () => now,
    signToken: signDemoInviteToken,
    readToken: readDemoInviteToken,
    nonceMatches: demoNonceMatches,
    hashNonce: hashDemoNonce,
    newId: () => `invite-${++ids}`,
    newNonce: () => `nonce-${ids}-${Math.random().toString(16).slice(2)}`,
    hashPassword: hashDemoPassword,
    verifyPassword: verifyDemoPassword,
  });
  return {
    repo,
    service,
    setNow(value: number) {
      now = value;
    },
  };
}

const prospect = {
  organizationName: "Northwind Vocational Experts",
  contactName: "Avery Sample",
  email: "avery.sample@northwind.example",
  tenantType: "vocational-expert",
  accessRole: "TENANT_ADMIN",
  accessDays: 10,
};

test("a demo invite token is single-use and is not stored or emailed", async () => {
  const { repo, service } = harness();
  const created = await service.createDemoInvite(prospect);
  assert.equal(created.ok, true);
  if (!created.ok) return;
  assert.equal(created.emailSent, false);
  assert.match(created.draft, /not emailed automatically/i);
  assert.equal(created.draft.includes(created.token), true);
  const stored = repo.invites.get(created.invite.id);
  assert.ok(stored);
  assert.equal(JSON.stringify(stored).includes(created.token), false);
  assert.equal(stored?.nonceHash === created.token, false);
  const read = readDemoInviteToken(created.token);
  assert.equal(read?.email, prospect.email);
  assert.equal(readDemoInviteToken(`${created.token}x`), null);

  const first = await service.claimDemoInvite({
    token: created.token,
    email: prospect.email,
    password: "sample-pass-1",
  });
  assert.equal(first.ok, true);
  if (first.ok) {
    assert.equal(first.user.password, "");
    assert.equal(first.user.tenantRole, "TENANT_ADMIN");
    assert.equal(first.user.demoAccess?.organizationName, prospect.organizationName);
  }
  const saved = repo.accounts.get(prospect.email);
  assert.ok(saved);
  assert.equal(saved?.passwordHashHex.includes("sample-pass-1"), false);
  assert.equal(saved?.passwordSaltHex.includes("sample-pass-1"), false);
  assert.equal(verifyDemoPassword("sample-pass-1", saved!.passwordSaltHex, saved!.passwordHashHex), true);

  const second = await service.claimDemoInvite({
    token: created.token,
    email: prospect.email,
    password: "sample-pass-2",
  });
  assert.equal(second.ok, false);
  if (!second.ok) assert.match(second.error, /already been used/);
});

test("the wrong email is rejected and does not consume the invite", async () => {
  const { service } = harness();
  const created = await service.createDemoInvite({ ...prospect, email: "right.person@northwind.example" });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const wrong = await service.claimDemoInvite({
    token: created.token,
    email: "someone.else@northwind.example",
    password: "sample-pass-1",
  });
  assert.equal(wrong.ok, false);
  if (!wrong.ok) assert.match(wrong.error, /different email address/);
  const forged = signDemoInviteToken({
    purpose: "demo-invite",
    id: created.invite.id,
    email: "right.person@northwind.example",
    nonce: "different-nonce",
  });
  const mismatch = await service.claimDemoInvite({
    token: forged,
    email: "right.person@northwind.example",
    password: "sample-pass-1",
  });
  assert.equal(mismatch.ok, false);
  const right = await service.claimDemoInvite({
    token: created.token,
    email: "right.person@northwind.example",
    password: "sample-pass-1",
  });
  assert.equal(right.ok, true);
});

test("expiry is enforced by the server for unclaimed invites, logins, and API calls", async () => {
  const { service, setNow } = harness();
  const created = await service.createDemoInvite({ ...prospect, email: "expired.demo@northwind.example" });
  assert.equal(created.ok, true);
  if (!created.ok) return;

  setNow(START + 8 * DAY);
  const late = await service.claimDemoInvite({
    token: created.token,
    email: "expired.demo@northwind.example",
    password: "sample-pass-1",
  });
  assert.equal(late.ok, false);
  if (!late.ok) assert.match(late.error, /expired/);

  setNow(START);
  const claimed = await service.claimDemoInvite({
    token: created.token,
    email: "expired.demo@northwind.example",
    password: "sample-pass-1",
  });
  assert.equal(claimed.ok, true);

  setNow(START + 10 * DAY + 1000);
  const login = await service.authorizeDemoLogin("expired.demo@northwind.example", "sample-pass-1");
  assert.equal(login.kind, "ended");
  if (login.kind === "ended") assert.equal(login.error, DEMO_ENDED_MESSAGE);
  const api = await service.authorizeDemoRequest("expired.demo@northwind.example");
  assert.equal(api.allow, false);
  if (!api.allow) assert.equal(api.error, DEMO_ENDED_MESSAGE);

  const extended = await service.extendDemoInvite(created.invite.id);
  assert.equal(extended.ok, true);
  const restored = await service.authorizeDemoLogin("expired.demo@northwind.example", "sample-pass-1");
  assert.equal(restored.kind, "accept");
  const open = await service.authorizeDemoRequest("expired.demo@northwind.example");
  assert.equal(open.allow, true);
});

test("revoke closes the claim link, login, and API access", async () => {
  const { service } = harness();
  const created = await service.createDemoInvite({ ...prospect, email: "revoked.demo@northwind.example" });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const revokedInvite = await service.revokeDemoInvite(created.invite.id);
  assert.equal(revokedInvite.ok, true);
  const claim = await service.claimDemoInvite({
    token: created.token,
    email: "revoked.demo@northwind.example",
    password: "sample-pass-1",
  });
  assert.equal(claim.ok, false);
  if (!claim.ok) assert.equal(claim.error, DEMO_REVOKED_MESSAGE);
  const extend = await service.extendDemoInvite(created.invite.id);
  assert.equal(extend.ok, false);

  const active = await service.createDemoInvite({ ...prospect, email: "active.revoked@northwind.example" });
  assert.equal(active.ok, true);
  if (!active.ok) return;
  const claimed = await service.claimDemoInvite({
    token: active.token,
    email: "active.revoked@northwind.example",
    password: "sample-pass-1",
  });
  assert.equal(claimed.ok, true);
  assert.equal((await service.revokeDemoInvite(active.invite.id)).ok, true);
  const login = await service.authorizeDemoLogin("active.revoked@northwind.example", "sample-pass-1");
  assert.equal(login.kind, "ended");
  if (login.kind === "ended") assert.equal(login.error, DEMO_REVOKED_MESSAGE);
  const api = await service.authorizeDemoRequest("active.revoked@northwind.example");
  assert.equal(api.allow, false);
  if (!api.allow) assert.equal(api.error, DEMO_REVOKED_MESSAGE);
});

test("there is no public sign-up path and public demo access stays off", async () => {
  const { service } = harness();
  const missing = await service.claimDemoInvite({ email: "new.person@example.com", password: "sample-pass-1" });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.error, DEMO_NO_PUBLIC_SIGNUP);
  const blank = await service.claimDemoInvite({ token: "   ", email: "new.person@example.com", password: "sample-pass-1" });
  assert.equal(blank.ok, false);
  if (!blank.ok) assert.equal(blank.error, DEMO_NO_PUBLIC_SIGNUP);

  assert.equal(DEMO_ACCESS_ENABLED, false);
  const master = await service.createDemoInvite({ ...prospect, email: "master.admin@pathwayspro.app" });
  assert.equal(master.ok, false);
  const seeded = await service.createDemoInvite({ ...prospect, email: "demo.counselor@pathwayspro.app" });
  assert.equal(seeded.ok, false);

  const apiRoot = new URL("../app/api/", import.meta.url);
  const routes = readdirSync(apiRoot);
  assert.equal(routes.includes("signup"), false);
  assert.equal(routes.includes("register"), false);
  assert.equal(existsSync(new URL("../app/api/signup/route.ts", import.meta.url)), false);
  assert.equal(existsSync(new URL("../app/api/register/route.ts", import.meta.url)), false);

  const claimRoute = readFileSync(new URL("../app/api/demo-invites/claim/route.ts", import.meta.url), "utf8");
  const loginRoute = readFileSync(new URL("../app/api/auth/login/route.ts", import.meta.url), "utf8");
  const middleware = readFileSync(new URL("../middleware.ts", import.meta.url), "utf8");
  const claimPage = readFileSync(new URL("../app/claim-account/page.tsx", import.meta.url), "utf8");
  assert.match(claimRoute, /DEMO_NO_PUBLIC_SIGNUP/);
  assert.match(claimRoute, /different email address/);
  assert.match(loginRoute, /authorizeDemoLogin/);
  assert.match(middleware, /authorizeDemoRequest/);
  assert.match(middleware, /DEMO_ENDED_MESSAGE/);
  assert.match(claimPage, /DEMO_NO_PUBLIC_SIGNUP/);
  assert.equal(claimPage.includes("Create a free account"), false);

  assert.equal(MASTER_PASSWORD_SALT_HEX, "4b600e9e7ec5f7a58c7c66b0800ac16e");
  assert.equal(
    MASTER_PASSWORD_HASH_HEX,
    "d61d696e9279c2ed3d44538b6d81b4acc5f76a6e5dd8b65a1a22892b963a60dca901c41ac89ec11a73a39f6bb3f6be93189cd196075d044824af93498b13d7f7",
  );

  const migration = readFileSync(new URL("../prisma/migrations/20261216190000_demo_invites/migration.sql", import.meta.url), "utf8");
  for (const statement of DEMO_INVITE_DDL) {
    assert.equal(migration.includes("DemoInvite"), true);
    assert.equal(statement.includes("DROP TABLE"), false);
  }
  assert.match(migration, /nonceHash/);
  assert.match(migration, /passwordHashHex/);
});

test("vocational expert demos are seeded with fictional sample cases only", async () => {
  const { service } = harness();
  const created = await service.createDemoInvite(prospect);
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const claimed = await service.claimDemoInvite({
    token: created.token,
    email: prospect.email,
    password: "sample-pass-1",
  });
  assert.equal(claimed.ok, true);
  const workspace = await service.sampleWorkspace(prospect.email);
  assert.equal(workspace.allow, true);
  if (!workspace.allow) return;
  assert.equal(workspace.samples.length, 2);
  assert.match(workspace.samples[0].caseNumber, /^VE-SAMPLE-/);
  for (const sample of workspace.samples) {
    assert.match(sample.summary, /[Ff]ictional/);
    assert.match(sample.summary, /Not a real/);
  }
});
