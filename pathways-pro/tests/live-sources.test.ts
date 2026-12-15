import assert from "node:assert/strict";
import test from "node:test";
import { latestAnnual } from "../lib/live-data/bls";
import { clearLiveCache } from "../lib/live-data/cache";
import { loadHypoSources } from "../lib/live-data/load";
import { bundledCrosswalk, parseCrosswalk, parseSkills, parseTasks } from "../lib/live-data/onet";
import { orsSeriesId } from "../lib/live-data/ors";
import { parseProjectionRows } from "../lib/live-data/projections";
import { bibliography, formatReference } from "../lib/live-data/source";
import snapshot from "../data/live-snapshot.json";

const NOW = Date.parse("2026-12-15T18:00:00.000Z");

test("the newest annual BLS point is kept and blanks are ignored", () => {
  const point = latestAnnual([
    { year: "2024", period: "A01", value: "10" },
    { year: "2025", period: "A01", value: "-" },
    { year: "2025", period: "M13", value: "99" },
    { year: "2023", period: "A01", value: "5" },
  ]);
  assert.deepEqual(point, { year: "2024", value: 10 });
  assert.equal(latestAnnual([{ year: "2025", period: "A01", value: "3089410" }])?.value, 3089410);
});

test("ORS series ids match the BLS guide for cashiers", () => {
  assert.equal(orsSeriesId("P", "22W", "00662"), "ORUP1000022W00000662");
  assert.equal(orsSeriesId("V", "22W", "64"), "ORUV1000022W00000064");
});

test("O*NET parsers read tasks, skills, and the DOT crosswalk", () => {
  assert.deepEqual(parseTasks({ task: [{ statement: "Receive payment." }] }), ["Receive payment."]);
  assert.deepEqual(parseSkills({ element: [{ name: "Service Orientation", importance: 60 }] }), [
    { name: "Service Orientation", importance: 60 },
  ]);
  assert.deepEqual(
    parseCrosswalk({ match: [{ code: "211.462-010", occupation: [{ code: "41-2011.00", title: "Cashiers" }] }] }, "211.462-010"),
    [{ dot: "211.462-010", soc: "41-2011.00", title: "Cashiers" }],
  );
  assert.equal(bundledCrosswalk(["211.462-010"])[0]?.soc, "41-2011.00");
});

test("projection rows keep the national BLS figures and drop incomplete rows", () => {
  const rows = parseProjectionRows({
    rows: [
      { STFIPS: "0", OccCode: "41-2011", Base: "3157200", Projected: "2843600", Change: "-313600", PercentChange: "-9.9", AvgAnnualOpenings: "542600", BaseYear: "2024", ProjYear: "2034" },
      { STFIPS: "17", OccCode: "41-2011", Base: "1", Projected: "1", Change: "0", PercentChange: "0", AvgAnnualOpenings: "1", BaseYear: "2024", ProjYear: "2034" },
      { STFIPS: "0", OccCode: "11-1011", Base: "n/a", Projected: "1", Change: "1", PercentChange: "1", AvgAnnualOpenings: "1" },
    ],
  });
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.base, 3157200);
  assert.equal(rows[0]?.percentChange, -9.9);
});

test("live OEWS is cited with its series URL and a failed call falls back without inventing a value", async () => {
  clearLiveCache();
  let calls = 0;
  const fetchImpl = async (url: string, init?: { body?: string }) => {
    calls += 1;
    const requested = JSON.parse(init?.body ?? "{}") as { seriesid?: string[]; registrationkey?: string };
    if (url.includes("bls.gov")) {
      assert.equal(requested.registrationkey, undefined);
      assert.match(url, /\/v1\/timeseries\/data/);
      const series = (requested.seriesid ?? []).map((seriesID) => ({
        seriesID,
        data: seriesID.endsWith("01") ? [{ year: "2025", period: "A01", value: "3089410" }] : [{ year: "2025", period: "A01", value: "-" }],
      }));
      return { ok: true, status: 200, json: async () => ({ status: "REQUEST_SUCCEEDED", message: [], Results: { series } }) };
    }
    if (url.includes("projectionscentral")) {
      return { ok: true, status: 200, json: async () => ({ rows: [] }) };
    }
    return { ok: false, status: 401, json: async () => ({}) };
  };
  const report = await loadHypoSources(
    {
      stateFips: "17",
      cbsa: "16980",
      areaName: "Chicago-Naperville-Elgin, IL-IN",
      socs: ["41-2011.00"],
      dots: ["211.462-010"],
      refresh: false,
    },
    { fetchImpl, now: NOW, env: {} },
  );
  const employment = report.national?.bySoc["41-2011.00"]?.employment;
  assert.equal(employment?.value, 3089410);
  assert.equal(employment?.source.origin, "live");
  assert.equal(employment?.source.url, "https://data.bls.gov/timeseries/OEUN000000000000041201101");
  assert.match(employment?.source.referencePeriod ?? "", /2025 annual/);
  const median = report.national?.bySoc["41-2011.00"]?.median;
  assert.equal(median?.value, 32880);
  assert.equal(median?.source.origin, "fallback");
  assert.equal(report.onet?.release, "O*NET-SOC 2019");
  assert.equal(report.onet?.source.origin, "fallback");
  assert.equal(report.access.onet, "missing");
  assert.equal(report.access.bls, "keyless");
  assert.equal(report.projections["41-2011"]?.base.value, 3157200);
  assert.equal(report.projections["41-2011"]?.base.source.origin, "fallback");
  const text = formatReference(report.references[0]!);
  assert.match(text, /Retrieved|Retrieval date not recorded/);
  assert.match(text, /https:\/\//);
  const again = await loadHypoSources(
    {
      stateFips: "17",
      cbsa: "16980",
      areaName: "Chicago-Naperville-Elgin, IL-IN",
      socs: ["41-2011.00"],
      dots: ["211.462-010"],
      refresh: false,
    },
    { fetchImpl, now: NOW, env: {} },
  );
  assert.equal(again.cached, true);
  assert.equal(calls, 3);
  const refreshed = await loadHypoSources(
    {
      stateFips: "17",
      cbsa: "16980",
      areaName: "Chicago-Naperville-Elgin, IL-IN",
      socs: ["41-2011.00"],
      dots: ["211.462-010"],
      refresh: true,
    },
    { fetchImpl, now: NOW, env: {} },
  );
  assert.equal(refreshed.cached, false);
  assert.ok(calls > 3);
});

test("a BLS miss with no snapshot is not available, and a key uses version 2", async () => {
  clearLiveCache();
  const fetchImpl = async (url: string, init?: { body?: string }) => {
    if (url.includes("bls.gov")) {
      const body = JSON.parse(init?.body ?? "{}") as { registrationkey?: string };
      assert.equal(body.registrationkey, "test-key");
      assert.match(url, /\/v2\/timeseries\/data/);
      return { ok: false, status: 503, json: async () => ({}) };
    }
    throw new Error("offline");
  };
  const report = await loadHypoSources(
    {
      stateFips: "17",
      cbsa: null,
      areaName: "",
      socs: ["99-9999.00"],
      dots: ["000.000-000"],
      refresh: true,
    },
    { fetchImpl, now: NOW, env: { BLS_API_KEY: "test-key" }, oewsRows: [], projectionRows: [] },
  );
  assert.equal(report.national?.bySoc["99-9999.00"]?.employment.value, null);
  assert.equal(report.national?.bySoc["99-9999.00"]?.employment.source.origin, "unavailable");
  assert.equal(report.projections["99-9999"]?.projected.value, null);
  const refs = bibliography(report.references);
  assert.equal(new Set(refs.map((item) => item.group)).size, refs.length);
  assert.ok(refs.some((item) => item.origin === "static" && item.url.includes("LIBDOT")));
});

test("the bundled cashier snapshot is the retrieved BLS release, not an estimate", () => {
  const national = snapshot.bls.find((row) => row.seriesId === "OEUN000000000000041201101");
  assert.equal(national?.year, "2025");
  assert.equal(national?.value, 3089410);
  const projection = snapshot.projections.find((row) => row.soc === "41-2011");
  assert.equal(projection?.baseYear, "2024");
  assert.equal(projection?.projYear, "2034");
  assert.equal(projection?.base, 3157200);
});
