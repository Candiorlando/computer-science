import assert from "node:assert/strict";
import test from "node:test";
import { findClientByCaseId } from "../lib/users";
import { registerClient } from "../lib/users";

test("a vocational client can be added with no email and a case number", () => {
  const result = registerClient({
    firstName: "Nora",
    lastName: "Quinn",
    dob: "1990-01-02",
    claimNumber: "SSA-DEMO-200",
    caseKind: "forensic",
    forensicSubtype: "ssa-ve",
    emailClient: false,
    counselorEmail: "demo.counselor@pathwayspro.app",
    counselorName: "Demo Counselor, CRC",
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.user.contactEmail, undefined);
  assert.equal(result.user.emailStatus, "not-requested");
  assert.equal(result.user.claimNumber, "SSA-DEMO-200");
  assert.equal(result.user.caseKind, "forensic");
  assert.equal(findClientByCaseId("VR-DEMO-0002")?.name, "Avery Chen");
});

test("emailing a client from the network form requires an address", () => {
  const result = registerClient({
    firstName: "Nora",
    lastName: "Quinn",
    dob: "1990-01-02",
    emailClient: true,
  });
  assert.equal(result.ok, false);
});
