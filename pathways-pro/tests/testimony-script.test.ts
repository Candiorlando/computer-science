import assert from "node:assert/strict";
import test from "node:test";
import {
  DISCOVERABILITY_NOTE,
  SSR_24_3P,
  TESTIMONY_WATERMARK,
  blankFacts,
  buildTestimonyScript,
  scriptStaysInsideFacts,
} from "../lib/testimony-script";

test("a litigation script stays inside the report and marks gaps", () => {
  const facts = blankFacts("forensic-vocational-evaluation", "VR-DEMO-0002");
  facts.clientName = "Avery Chen";
  facts.reportText = "The report finds sedentary work only.";
  facts.reportSigned = true;
  const text = buildTestimonyScript(facts);
  assert.match(text, new RegExp(TESTIMONY_WATERMARK));
  assert.match(text, /26\(b\)\(4\)/);
  assert.match(text, /Avery Chen/);
  assert.match(text, /sedentary work only/);
  assert.match(text, /Do not testify beyond it/);
  assert.match(text, /\[FILL IN\]/);
  assert.equal(text.includes("CRC: [FILL IN]"), true);
  assert.equal(/D\. SSA hearing sequence/.test(text), false);
  assert.match(text, /25 pounds/);
  assert.equal(DISCOVERABILITY_NOTE.includes("26(b)(4)"), true);
});

test("the SSA script cites SSR 24-3p and leaves O*NET out of the hearing", () => {
  const facts = blankFacts("ssa-hearing", "VR-DEMO-0002");
  facts.pastWork = [{ title: "Cashier", dot: "211.462-010", national: "458555 derived", exertion: "light", skill: "unskilled", svp: "2" }];
  facts.hypotheticals = [{
    label: "Hypothetical 1",
    wording: "Sedentary work.",
    offTask: "10",
    absences: "1",
    jobs: [{ title: "Addresser", dot: "209.587-010", national: "100 derived", exertion: "sedentary", skill: "unskilled", svp: "2" }],
  }];
  const text = buildTestimonyScript(facts);
  assert.match(text, /SSR 24-3p/);
  assert.match(text, /January 6, 2025/);
  assert.match(text, /rescinded and replaced SSR 00-4p/i);
  assert.match(text, /211\.462-010/);
  assert.match(text, /Off-task tolerance: 10/);
  assert.match(text, /DOT and SCO only/);
  assert.match(text, /Do not testify that SSR 00-4p still requires/);
  assert.equal(SSR_24_3P.includes("https://www.ssa.gov/OP_Home/rulings/di/02/SSR2024-03-di-02.html"), true);
});

test("a precluded hypothetical keeps the no-work finding", () => {
  const facts = blankFacts("ssa-hearing", "VR-DEMO-0002");
  facts.hypotheticals = [{
    label: "Hypothetical 1",
    wording: "Off task above the usual tolerance.",
    offTask: "15",
    absences: "0",
    jobs: [],
    finding: "Off-task behavior above 10% exceeds what competitive unskilled work customarily tolerates, so the hypothetical precludes work.",
  }];
  const text = buildTestimonyScript(facts);
  assert.match(text, /precludes work/);
  assert.equal(text.includes("[FILL IN] This hypothetical has no saved occupations."), false);
});

test("a model draft that adds a number is rejected", () => {
  const source = buildTestimonyScript(blankFacts("labor-market-analysis", "VR-1"));
  assert.equal(scriptStaysInsideFacts(source, source), true);
  assert.equal(scriptStaysInsideFacts(source, source.replace("[FILL IN]", "CRC 12345")), false);
  assert.equal(scriptStaysInsideFacts(source, source.replace("20 pounds", "15 pounds")), false);
  assert.equal(scriptStaysInsideFacts(source, "A new opinion."), false);
});
