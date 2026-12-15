import assert from "node:assert/strict";
import test from "node:test";
import { readPortalInvite, signPortalInvite } from "../lib/portal-invite-token.server";
import {
  PORTAL_INVITE_NOTE,
  buildPortalInvite,
  draftPortalMessage,
  openPortalAccount,
} from "../lib/portal-invites";
import { registerBusinessUser } from "../lib/users";

const counselor = {
  kind: "business" as const,
  recordId: "org-north-clinic",
  orgName: "North Clinic",
  contactName: "Mina Cole",
  email: "mina.cole@northclinic.example",
  counselorName: "Avery Counselor",
  counselorEmail: "demo.counselor@pathwayspro.app",
  now: Date.parse("2026-12-15T00:00:00.000Z"),
};

test("a portal invite stays pending and is not emailed", () => {
  const built = buildPortalInvite(counselor);
  assert.equal(built.ok, true);
  if (!built.ok) return;
  assert.equal(built.invite.status, "pending");
  const token = signPortalInvite(built.invite);
  const read = readPortalInvite(token);
  assert.equal(read?.recordId, "org-north-clinic");
  assert.equal(readPortalInvite(`${token}x`), null);
  const draft = draftPortalMessage(built.invite, "https://www.pathwayspro.app/claim-account?token=sample");
  assert.match(draft, /was not emailed automatically/);
  assert.match(draft, new RegExp(PORTAL_INVITE_NOTE));
  assert.equal(draft.includes("mina.cole@northclinic.example") || draft.includes("North Clinic"), true);
});

test("claiming an invite opens a portal on the existing record", () => {
  const built = buildPortalInvite({ ...counselor, email: "portal.north@example.com", id: "invite-north" });
  assert.equal(built.ok, true);
  if (!built.ok) return;
  const opened = openPortalAccount(built.invite, "portal-pass-1");
  assert.equal(opened.ok, true);
  const expired = { ...built.invite, exp: Date.parse("2020-01-01T00:00:00.000Z") };
  assert.equal(openPortalAccount(expired, "portal-pass-1").ok, false);
});

test("a record can be saved with no portal password", () => {
  const saved = registerBusinessUser({
    firstName: "No",
    lastName: "Portal",
    email: "no.portal@example.com",
    password: "",
    title: "Owner",
    scopeRole: "hr_director",
    orgName: "Quiet Shop",
    existingOrgId: "org-quiet-shop",
    portalAccess: false,
  });
  assert.equal(saved.ok, true);
  if (!saved.ok) return;
  assert.equal(saved.user.password, "");
  assert.equal(saved.user.orgId, "org-quiet-shop");
});
