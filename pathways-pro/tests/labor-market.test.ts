import assert from "node:assert/strict";
import test from "node:test";
import { demoProfile } from "../lib/hypo-filter";
import {
  applyObservation,
  emptySlice,
  metroArea7,
  nationalArea7,
  oewsSeriesId,
  planSeries,
  primarySoc,
  transferableOccupations,
} from "../lib/labor-market";
import { countyArea } from "../lib/labor-market-areas";

test("Chicago cashier maps to the public OEWS series and Cook County metro", () => {
  const profile = demoProfile();
  assert.equal(profile.location.zip, "60601");
  assert.equal(profile.location.cbsa, "16980");
  const area = countyArea("17", "031");
  assert.equal(area?.cbsa, "16980");
  assert.equal(area?.metro, true);
  assert.equal(primarySoc("211.462-010")?.soc, "41-2011.00");
  assert.equal(
    oewsSeriesId("M", metroArea7("16980"), "412011", "01"),
    "OEUM001698000000041201101",
  );
  assert.equal(
    oewsSeriesId("N", nationalArea7(), "412011", "01"),
    "OEUN000000000000041201101",
  );
  const planned = planSeries(["41-2011.00"], "17", "16980");
  assert.equal(planned.filter((item) => item.area === "national").length, 6);
  const slice = emptySlice();
  applyObservation(slice, "median", "-");
  applyObservation(slice, "employment", "");
  assert.equal(slice.median, null);
  assert.equal(slice.employment, null);
});

test("unskilled past work does not invent transferable occupations", () => {
  const result = transferableOccupations(demoProfile().pastWork);
  assert.equal(result.jobs.length, 0);
  assert.match(result.note, /Unskilled/);
});
