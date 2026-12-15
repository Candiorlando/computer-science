import assert from "node:assert/strict";
import test from "node:test";
import {
  APPORTIONMENT,
  ORS_STRENGTH_NOTE,
  occupationDetail,
  researchExport,
  residualOccupations,
  searchOccupations,
  transferableOccupations,
} from "../lib/occupational-research";

test("the job browser finds the demo cashier by title, DOT, and SOC", () => {
  const byTitle = searchOccupations({ text: "cashier", dot: "", soc: "", industry: "" });
  assert.equal(byTitle[0]?.dot, "211.462-010");
  const byDot = searchOccupations({ text: "", dot: "211.462-010", soc: "", industry: "" });
  assert.equal(byDot.length, 1);
  const bySoc = searchOccupations({ text: "", dot: "", soc: "41-2011", industry: "445110" });
  assert.ok(bySoc.some((job) => job.dot === "211.462-010"));
  const detail = occupationDetail("211.462-010");
  assert.equal(detail?.soc[0]?.soc, "41-2011.00");
  assert.ok(detail?.absent.includes("Work fields"));
  assert.ok(detail?.absent.includes("MPSMS"));
});

test("SSR 82-41 does not transfer the unskilled cashier, and litigation still discloses the method", () => {
  const ssr = transferableOccupations(["211.462-010"], "ssr-82-41");
  assert.equal(ssr.hits.length, 0);
  assert.match(ssr.note, /unskilled/i);
  const litigation = transferableOccupations(["211.462-010"], "litigation");
  assert.match(litigation.note, /not scored/);
});

test("residual search respects strength and SVP and the export names the apportionment", () => {
  const sedentary = residualOccupations({ strength: "sedentary", maxSvp: 2 });
  assert.ok(sedentary.every((job) => job.strength === "sedentary" && job.svp <= 2));
  assert.equal(sedentary.some((job) => job.dot === "211.462-010"), false);
  const text = researchExport({ caseId: "VR-DEMO-0002", mode: "ssa", body: "Cashier." });
  assert.match(text, /SSA mode/);
  assert.match(text, new RegExp(APPORTIONMENT.slice(0, 24)));
  assert.match(text, new RegExp(ORS_STRENGTH_NOTE.slice(0, 20)));
  assert.match(text, /References/);
  assert.equal(text.includes("SkillTRAN"), false);
});
