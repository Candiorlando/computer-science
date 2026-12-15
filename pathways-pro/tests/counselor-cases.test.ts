import assert from "node:assert/strict";
import test from "node:test";
import { caseAccess, clientsForCounselor } from "../lib/counselor-cases";
import { COUNSELORS } from "../lib/users";

const marcus = COUNSELORS["counselor.chicagometro@pathwayspro.app"]!;
const demo = COUNSELORS["demo.counselor@pathwayspro.app"]!;

test("Marcus sees his agency client and the shared demo cases", () => {
  const ids = clientsForCounselor(marcus).map((client) => client.caseId);
  assert.ok(ids.includes("CM-2026-0007"));
  assert.ok(ids.includes("VR-DEMO-0001"));
  assert.ok(ids.includes("VR-DEMO-0002"));
  assert.ok(ids.includes("VR-DEMO-0003"));
  assert.equal(ids.includes("LS-2026-0003"), false);
});

test("IPE access follows the case in the URL", () => {
  assert.equal(caseAccess(marcus, "VR-DEMO-0002"), "ok");
  assert.equal(caseAccess(marcus, "CM-2026-0007"), "ok");
  assert.equal(caseAccess(marcus, "PP-2026-0451"), "missing");
  assert.equal(caseAccess(marcus, "LS-2026-0003"), "denied");
  assert.equal(caseAccess(demo, "VR-DEMO-0002"), "ok");
});
