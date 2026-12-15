import assert from "node:assert/strict";
import test from "node:test";
import {
  demoProfile,
  filterHypothetical,
  precludesAllWork,
  standardSequence,
  openRfc,
} from "../lib/hypo-filter";

test("demo case past work is the cashier and a light hypothetical can still do it", () => {
  const profile = demoProfile();
  assert.equal(profile.caseId, "VR-DEMO-0002");
  assert.equal(profile.pastWork[0]?.dot, "211.462-010");
  const [first] = standardSequence(profile, openRfc("light"));
  const result = filterHypothetical(profile, first!);
  assert.equal(result.precludedAll, false);
  assert.match(result.pastWork[0]!.generally, /Able to perform as generally performed/);
  assert.ok(result.otherCount > 0);
  assert.deepEqual(
    result.byExertion.map((row) => row.exertion),
    ["sedentary", "light", "medium", "heavy", "very-heavy"],
  );
  assert.deepEqual(result.bySvp.map((row) => row.svp), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.ok(result.byExertion.find((row) => row.exertion === "sedentary")!.tally.withinCount > 0);
  assert.ok(result.byExertion.find((row) => row.exertion === "light")!.tally.withinCount > 0);
  assert.equal(result.byExertion.find((row) => row.exertion === "heavy")!.tally.withinCount, 0);
  assert.ok(result.byExertion.find((row) => row.exertion === "heavy")!.tally.count > 0);
  assert.equal(result.otherWork.length, result.byExertion.reduce((sum, row) => sum + row.tally.count, 0));
  assert.ok(result.nationalTotal > 0);
  assert.equal(
    result.nationalTotal,
    result.otherWork.filter((job) => job.withinHypothetical).reduce((sum, job) => sum + (job.national ?? 0), 0),
  );
  assert.equal(result.pastWork[0]?.dot, "211.462-010");
  assert.equal(result.pastWork[0]?.national, 458555);
});

test("the last standard hypothetical precludes all work", () => {
  const profile = demoProfile();
  const sequence = standardSequence(profile, openRfc("medium"));
  assert.equal(sequence.length, 4);
  const last = filterHypothetical(profile, sequence[3]!);
  assert.equal(last.precludedAll, true);
  assert.equal(last.otherCount, 0);
  assert.match(sequence[3]!.wording, /Hypothetical 4/);
});

test("off-task above 10 percent precludes unskilled work", () => {
  const reason = precludesAllWork({ ...openRfc("sedentary"), offTaskPercent: 15 });
  assert.ok(reason);
});

test("a heavy military example is not past work at sedentary", () => {
  const profile = demoProfile();
  profile.pastWork.push({
    id: "army",
    military: true,
    branch: "US Army",
    title: "Infantryman",
    dot: "",
    svp: 4,
    skill: "semi-skilled",
    exertionGenerally: "heavy",
    exertionActually: "heavy",
    tasks: "Foot patrol and land navigation.",
    acquiredSkills: "Stamina and teamwork.",
  });
  const hypo = standardSequence(profile, openRfc("sedentary"))[0]!;
  const result = filterHypothetical(profile, hypo);
  const army = result.pastWork.find((item) => item.id === "army");
  assert.match(army?.generally ?? "", /Not able to perform as generally performed/);
  assert.match(army?.generally ?? "", /military title/);
});
