import assert from "node:assert/strict";
import test from "node:test";
import { allocateCaseId, buildNewCase, profileForClient } from "../lib/new-case";

const counselor = { email: "demo.counselor@pathwayspro.app", name: "Demo Counselor", credentials: "CRC" };

test("a forensic case can be created with no email and does not queue a message", () => {
  const result = buildNewCase(
    {
      name: "Riley Quinn",
      caseKind: "forensic",
      forensicSubtype: "ssa-ve",
      referralSource: "Hearing office",
      claimNumber: "SSA-DEMO-100",
      city: "Chicago",
      state: "IL",
      zip: "60601",
      county: "Cook",
    },
    counselor,
    [],
  );
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.emailSent, false);
  assert.equal(result.client.emailStatus, "not-requested");
  assert.equal(result.client.emailClient, false);
  assert.equal(result.client.contactEmail, undefined);
  assert.equal(result.client.caseId, "FN-2026-0001");
  assert.equal(result.client.claimNumber, "SSA-DEMO-100");
  assert.equal(result.client.counselorEmail, counselor.email);
  assert.equal(profileForClient(result.client).location.zip, "60601");
  assert.equal(profileForClient(result.client).location.stateFips, "17");
  assert.equal(profileForClient(result.client).caseType, "ssa-disability");
  assert.equal(profileForClient(result.client).pastWork.length, 0);
});

test("emailing a forensic client requires an address and still does not send", () => {
  const missing = buildNewCase(
    { name: "Riley Quinn", caseKind: "forensic", forensicSubtype: "ssa-ve", emailClient: true },
    counselor,
    [],
  );
  assert.equal(missing.ok, false);
  const opted = buildNewCase(
    {
      name: "Riley Quinn",
      caseKind: "forensic",
      forensicSubtype: "workers-comp",
      email: "riley@example.com",
      emailClient: true,
    },
    counselor,
    ["FN-2026-0001"],
  );
  assert.equal(opted.ok, true);
  if (!opted.ok) return;
  assert.equal(opted.emailSent, false);
  assert.equal(opted.client.emailStatus, "opted-in-not-sent");
  assert.equal(opted.client.contactEmail, "riley@example.com");
  assert.equal(allocateCaseId("forensic", ["FN-2026-0001", "FN-2026-0004"], 2026), "FN-2026-0005");
});

test("vocational rehabilitation can omit contact information", () => {
  const result = buildNewCase({ name: "Avery Chen", caseKind: "vocational-rehabilitation" }, counselor, []);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.client.caseId, "VR-2026-0001");
  assert.equal(result.client.emailStatus, "not-requested");
  assert.equal(result.client.forensicSubtype, undefined);
});
