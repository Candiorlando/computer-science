import snapshotFile from "../../data/live-snapshot.json";
import {
  planSeries,
  type GeoKind,
  type SeriesPlan,
} from "../labor-market";
import { fetchBlsAnnual, type AnnualPoint, type FetchLike } from "./bls";
import { blsSeriesUrl, makeSource, type Cited, type DataOrigin, type SourceRecord } from "./source";

export type SnapshotRow = { seriesId: string; year: string; value: number };

const MEASURE_LABEL: Record<SeriesPlan["measure"], string> = {
  employment: "employment",
  p10: "10th percentile annual wage",
  p25: "25th percentile annual wage",
  median: "median annual wage",
  p75: "75th percentile annual wage",
  p90: "90th percentile annual wage",
};

export type OewsSlice = Record<SeriesPlan["measure"], Cited<number>>;

export type OewsArea = {
  areaType: GeoKind;
  areaCode: string;
  areaName: string;
  bySoc: Record<string, OewsSlice>;
};

const bundled = new Map(
  (snapshotFile.bls as SnapshotRow[]).map((row) => [row.seriesId, row]),
);

export function oewsPlans(socs: string[], stateFips: string, cbsa: string | null, registered: boolean): SeriesPlan[] {
  const plans = planSeries(socs, stateFips, cbsa);
  if (registered) return plans;
  return plans.filter((plan) => plan.measure === "employment" || plan.measure === "median");
}

export async function loadOews(input: {
  socs: string[];
  stateFips: string;
  stateName: string;
  cbsa: string | null;
  areaName: string;
  fetchImpl: FetchLike;
  apiKey?: string;
  now: number;
  rows?: SnapshotRow[];
  dataYear?: string | null;
}): Promise<{ areas: Record<GeoKind, OewsArea | null>; sources: SourceRecord[]; messages: string[] }> {
  const registered = Boolean(input.apiKey);
  const plans = oewsPlans(input.socs, input.stateFips, input.cbsa, registered);
  const year = input.dataYear ? Number(input.dataYear) : new Date(input.now).getUTCFullYear();
  const messages: string[] = [];
  messages.push("OEWS annual figures use the May reference month.");
  if (!registered) {
    messages.push("BLS_API_KEY is not set. The keyless API is limited to employment and the median annual wage.");
  }
  let live = new Map<string, AnnualPoint | null>();
  try {
    const result = await fetchBlsAnnual(plans.map((plan) => plan.seriesId), {
      fetchImpl: input.fetchImpl,
      apiKey: input.apiKey,
      startYear: input.dataYear ? year : year - 2,
      endYear: year,
      year: input.dataYear ?? null,
    });
    live = result.points;
    messages.push(...result.messages);
  } catch {
    messages.push("The BLS public API could not be reached.");
  }
  const table = input.rows ? new Map(input.rows.map((row) => [row.seriesId, row])) : bundled;
  const retrievedAt = new Date(input.now).toISOString();
  const sources: SourceRecord[] = [];
  const areas: Record<GeoKind, OewsArea | null> = {
    national: emptyArea("national", "0000000", "United States"),
    state: emptyArea("state", input.stateFips, input.stateName),
    metropolitan: input.cbsa ? emptyArea("metropolitan", input.cbsa, input.areaName || `CBSA ${input.cbsa}`) : null,
  };
  for (const plan of plans) {
    const area = areas[plan.area];
    if (!area) continue;
    const slice = area.bySoc[plan.soc] ?? blankSlice(plan, input, retrievedAt);
    const saved = table.get(plan.seriesId);
    const savedForYear = saved && (!input.dataYear || saved.year === input.dataYear) ? saved : null;
    const sawLive = live.has(plan.seriesId);
    const observed = sawLive ? live.get(plan.seriesId) ?? null : null;
    const observedForYear = observed && (!input.dataYear || observed.year === input.dataYear) ? observed : null;
    const cited = citeMeasure(plan, observedForYear, sawLive && observedForYear ? null : savedForYear, retrievedAt, input.areaName);
    slice[plan.measure] = cited.value;
    sources.push(cited.source);
    area.bySoc[plan.soc] = slice;
  }
  return { areas, sources, messages };
}

function citeMeasure(
  plan: SeriesPlan,
  live: AnnualPoint | null,
  saved: SnapshotRow | null | undefined,
  retrievedAt: string,
  metroName: string,
): { value: Cited<number>; source: SourceRecord } {
  const geography = plan.area === "national" ? "United States" : plan.area === "state" ? "state" : metroName || "metropolitan area";
  const group = `oews|${plan.area}|${plan.soc}|${live?.year ?? saved?.year ?? "none"}`;
  let value: number | null = null;
  let origin: DataOrigin = "unavailable";
  let period: string | null = null;
  let when: string | null = null;
  if (live) {
    value = live.value;
    origin = "live";
    period = `May ${live.year}`;
    when = retrievedAt;
  } else if (saved) {
    value = saved.value;
    origin = "fallback";
    period = `May ${saved.year}`;
    when = null;
  }
  const source = makeSource({
    agency: "U.S. Bureau of Labor Statistics",
    dataset: "Occupational Employment and Wage Statistics",
    detail: `${plan.soc}, ${geography}, ${MEASURE_LABEL[plan.measure]}`,
    referencePeriod: period,
    url: blsSeriesUrl(plan.seriesId),
    retrievedAt: when,
    origin,
    cached: false,
    group,
  });
  return { value: { value, source }, source };
}

function blankSlice(
  plan: SeriesPlan,
  input: { areaName: string },
  retrievedAt: string,
): OewsSlice {
  const measures = ["employment", "p10", "p25", "median", "p75", "p90"] as const;
  const slice = {} as OewsSlice;
  for (const measure of measures) {
    const cited = citeMeasure({ ...plan, measure }, null, undefined, retrievedAt, input.areaName);
    slice[measure] = cited.value;
  }
  return slice;
}

function emptyArea(areaType: GeoKind, areaCode: string, areaName: string): OewsArea {
  return { areaType, areaCode, areaName, bySoc: {} };
}
