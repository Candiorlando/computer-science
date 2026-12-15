import assert from "node:assert/strict";
import test from "node:test";
import { annualForYear } from "../lib/live-data/bls";
import { addProfileVersion, cloneHypothetical, compareHypotheticals, versionsForCase } from "../lib/claimant-profile";
import { demoProfile, openRfc, type Hypothetical } from "../lib/hypo-filter";
import { resultsFor } from "../lib/claimant-profile";

test("profile versions stay on the case they were saved for", () => {
  const demo = demoProfile();
  const other = { ...demo, caseId: "VR-OTHER-0001", clientName: "Demo Only" };
  let store = addProfileVersion({}, { profile: demo, rfc: openRfc("light"), savedAt: "2026-12-15T18:00:00.000Z" });
  store = addProfileVersion(store, { profile: other, rfc: openRfc("sedentary"), savedAt: "2026-12-15T19:00:00.000Z" });
  const demoVersions = versionsForCase(store, "VR-DEMO-0002");
  assert.equal(demoVersions.length, 1);
  assert.equal(demoVersions[0]?.profile.clientName, "Avery Chen");
  assert.equal(versionsForCase(store, "VR-OTHER-0001")[0]?.rfc.exertion, "sedentary");
  assert.equal(JSON.stringify(store).includes("real-client@"), false);
});

test("a tighter hypothetical drops occupations that the previous one kept", () => {
  const profile = demoProfile();
  const loose: Hypothetical = { id: "h1", label: "Hypothetical 1", wording: "Light work.", limits: openRfc("light") };
  const tight: Hypothetical = { id: "h2", label: "Hypothetical 2", wording: "Sedentary work.", limits: openRfc("sedentary") };
  const columns = compareHypotheticals(resultsFor(profile, [loose, tight]));
  assert.equal(columns[0]?.droppedCount, 0);
  assert.ok((columns[1]?.droppedCount ?? 0) > 0);
  assert.ok((columns[1]?.remainingCount ?? 0) < (columns[0]?.remainingCount ?? 0));
  const copy = cloneHypothetical(loose);
  assert.notEqual(copy.id, loose.id);
  assert.equal(copy.limits.exertion, "light");
});

test("a requested OEWS year is used only when that year is present", () => {
  const rows = [
    { year: "2024", period: "A01", value: "10" },
    { year: "2025", period: "A01", value: "12" },
  ];
  assert.equal(annualForYear(rows, "2024")?.value, 10);
  assert.equal(annualForYear(rows, "2025")?.value, 12);
  assert.equal(annualForYear(rows, "2022"), null);
  assert.equal(annualForYear(rows, null)?.value, 12);
});
