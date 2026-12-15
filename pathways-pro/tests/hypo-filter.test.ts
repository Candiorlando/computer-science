import assert from "node:assert/strict";
import test from "node:test";
import { filterHypothetical } from "../lib/hypo-filter.ts";

test("a sedentary unskilled hypothetical keeps only matching demo occupations", () => {
  const result = filterHypothetical({
    name: "Sedentary unskilled",
    strengthCeiling: "sedentary",
    skillCeiling: "unskilled",
    sitStand: false,
    offTaskPrecludes: false,
  });
  assert.ok(result.kept.length > 0);
  for (const occ of result.kept) {
    assert.equal(occ.strength, "sedentary");
    assert.ok(occ.jobZone <= 2);
  }
  assert.ok(result.dropped.some((occ) => occ.title === "Carpenter"));
  assert.equal(result.precluded, false);
});

test("off-task above the demo screen drops the whole list", () => {
  const result = filterHypothetical({
    name: "Off task",
    strengthCeiling: "heavy",
    skillCeiling: "skilled",
    sitStand: false,
    offTaskPrecludes: true,
  });
  assert.equal(result.kept.length, 0);
  assert.ok(result.dropped.length > 0);
  assert.equal(result.precluded, true);
});
