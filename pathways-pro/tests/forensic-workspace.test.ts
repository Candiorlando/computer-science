import assert from "node:assert/strict";
import test from "node:test";
import { getService } from "../lib/service-catalog";
import { ASSESSMENT_TOOLS } from "../lib/assessment-tools";
import {
  addBusinessDays,
  buildRule26Draft,
  emptyWorkspace,
  FORENSIC_BUSINESS_DAYS,
  FORENSIC_STANDARDS,
  incompleteStandards,
  wageRequestForCase,
} from "../lib/forensic-workspace";

test("the six litigation services use Candi's names, prices, and turnaround", () => {
  const expected = [
    ["forensic-vocational-evaluation", "Forensic Vocational Evaluation", 250000, "flat", "14–21 business days"],
    ["earning-capacity-assessment", "Wage-Earning Capacity / Loss of Earning Capacity", 180000, "flat", "10–14 business days"],
    ["labor-market-analysis", "Labor Market Assessment (Litigation)", 100000, "flat", "7–10 business days"],
    ["expert-testimony-deposition", "Expert Testimony & Deposition Support", 42500, "hourly", "Scheduled per counsel"],
    ["forensic-file-review-rebuttal", "VE File Review & Rebuttal Report", 295000, "flat", "10–14 business days"],
    ["transferable-skills-analysis", "Transferable Skills Analysis (Litigation)", 75000, "flat", "5–7 business days"],
  ] as const;
  for (const [id, title, cents, unit, turnaround] of expected) {
    const service = getService(id);
    assert.equal(service?.title, title);
    assert.equal(service?.defaultPriceCents, cents);
    assert.equal(service?.priceUnit, unit);
    assert.equal(service?.turnaround, turnaround);
  }
});

test("a due date counts business days and skips the weekend", () => {
  assert.equal(addBusinessDays(new Date("2026-12-11T12:00:00.000Z"), 1), "2026-12-14");
  assert.equal(FORENSIC_BUSINESS_DAYS["forensic-vocational-evaluation"], 21);
  assert.equal(FORENSIC_BUSINESS_DAYS["expert-testimony-deposition"], null);
});

test("an unsigned report warns while a standard is open and cites the sources", () => {
  const workspace = emptyWorkspace();
  const open = incompleteStandards("forensic-vocational-evaluation", workspace);
  assert.ok(open.length > 0);
  assert.ok(open.every((item) => item.authority.citation));
  const draft = buildRule26Draft({
    serviceId: "forensic-vocational-evaluation",
    serviceTitle: "Forensic Vocational Evaluation",
    caseId: "VR-DEMO-0002",
    clientName: "Avery Chen",
    workspace,
  });
  assert.match(draft.text, /required standard items still incomplete/i);
  assert.match(draft.text, /References/);
  assert.match(draft.text, /https:\/\/www\.law\.cornell\.edu\/rules\/frcp\/rule_26/);
  assert.match(draft.text, /DOTPARTS/);
  assert.match(draft.text, /not signed/i);
  workspace.checks = Object.fromEntries(FORENSIC_STANDARDS["forensic-vocational-evaluation"].map((item) => [item.id, { done: true, notes: "", evidence: "" }]));
  assert.equal(incompleteStandards("forensic-vocational-evaluation", workspace).length, 0);
});

test("OEWS wages use the case place and occupations", () => {
  const missing = wageRequestForCase({ texts: ["211.462-010"] });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.match(missing.message, /no state and ZIP/i);
  const wages = wageRequestForCase({ state: "TX", zip: "78701", city: "Austin", texts: ["211.462-010"] });
  assert.equal(wages.ok, true);
  if (wages.ok) {
    assert.equal(wages.body.state, "TX");
    assert.equal(wages.body.zip, "78701");
    assert.equal(wages.body.cbsa, "");
    assert.ok(wages.socs.some((soc) => soc.startsWith("41-2011")));
    assert.equal(wages.body.socs.includes("41-2011.00") || wages.socs.some((soc) => soc.startsWith("41-2011")), true);
  }
  const empty = wageRequestForCase({ state: "IL", zip: "60601", city: "Chicago", texts: ["no codes"] });
  assert.equal(empty.ok, false);
});

test("WRAT records scores and the FCE records measured results", () => {
  const wrat = ASSESSMENT_TOOLS.find((tool) => tool.id === "wide-range-achievement-test");
  const fce = ASSESSMENT_TOOLS.find((tool) => tool.id === "functional-capacity-evaluation");
  assert.equal(wrat?.items.length, 5);
  assert.equal(fce?.items.length, 7);
  const wratText = wrat?.items.map((item) => item.prompt).join(" ");
  assert.match(wratText ?? "", /Norm table citation/);
  assert.equal(/which word means|spell the word|solve 12 x/i.test(wratText ?? ""), false);
  assert.match(fce?.items[0]?.prompt ?? "", /does not administer an FCE/i);
  assert.ok(wrat?.audiences.includes("business"));
  assert.ok(fce?.audiences.includes("vendor"));
});
