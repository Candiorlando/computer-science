import codesFile from "../../data/ors-occupation-codes.json";
import snapshotFile from "../../data/live-snapshot.json";
import { socSeriesCode } from "../labor-market";
import { fetchBlsAnnual, type AnnualPoint, type FetchLike } from "./bls";
import { blsSeriesUrl, makeSource, type Cited, type SourceRecord } from "./source";
import type { SnapshotRow } from "./oews";

const bySoc6 = codesFile.bySoc6 as Record<string, { ors: string; title: string }>;

export type OrsItem = {
  id: string;
  label: string;
  group: string;
  requirement: "P" | "E" | "V";
  estimate: string;
};

/** Estimate codes from the BLS ORS series ID guide. Add a row to request another element. */
export const ORS_ITEMS: OrsItem[] = [
  { id: "strength-sedentary", label: "Sedentary strength", group: "Strength", requirement: "P", estimate: "00661" },
  { id: "strength-light", label: "Light strength", group: "Strength", requirement: "P", estimate: "00662" },
  { id: "strength-medium", label: "Medium strength", group: "Strength", requirement: "P", estimate: "00663" },
  { id: "strength-heavy", label: "Heavy strength", group: "Strength", requirement: "P", estimate: "00664" },
  { id: "strength-very-heavy", label: "Very heavy strength", group: "Strength", requirement: "P", estimate: "00665" },
  { id: "svp-demo", label: "SVP, short demonstration only", group: "Specific vocational preparation", requirement: "V", estimate: "00064" },
  { id: "svp-1-month", label: "SVP, beyond a short demonstration through 1 month", group: "Specific vocational preparation", requirement: "V", estimate: "00065" },
  { id: "svp-3-months", label: "SVP, over 1 month through 3 months", group: "Specific vocational preparation", requirement: "V", estimate: "00066" },
  { id: "svp-10-years", label: "SVP, over 10 years", group: "Specific vocational preparation", requirement: "V", estimate: "00072" },
  { id: "stoop", label: "Stooping required", group: "Postural", requirement: "P", estimate: "01223" },
  { id: "kneel-none", label: "Kneeling not required", group: "Postural", requirement: "P", estimate: "00409" },
  { id: "crouch-none", label: "Crouching not required", group: "Postural", requirement: "P", estimate: "00592" },
  { id: "ladders-none", label: "Climbing ladders, ropes, or scaffolds not required", group: "Postural", requirement: "P", estimate: "00381" },
  { id: "heights-none", label: "Not exposed to heights", group: "Environmental", requirement: "E", estimate: "00520" },
  { id: "noise-loud", label: "Exposed to loud noise", group: "Environmental", requirement: "E", estimate: "00573" },
  { id: "contaminants-none", label: "Not exposed to hazardous contaminants", group: "Environmental", requirement: "E", estimate: "00772" },
];

export function orsOccupation(soc: string): { ors: string; title: string } | null {
  const soc6 = socSeriesCode(soc);
  if (!soc6) return null;
  return bySoc6[soc6] ?? null;
}

export function orsSeriesId(requirement: OrsItem["requirement"], occupation: string, estimate: string): string {
  return `ORU${requirement}10000${occupation}000${estimate.padStart(5, "0")}`;
}

export async function loadOrs(input: {
  soc: string | null;
  fetchImpl: FetchLike;
  apiKey?: string;
  now: number;
  rows?: SnapshotRow[];
  dataYear?: string | null;
}): Promise<{ items: { item: OrsItem; cited: Cited<number> }[]; sources: SourceRecord[]; messages: string[] }> {
  const messages: string[] = [];
  if (!input.soc) return { items: [], sources: [], messages: ["No occupation was available for the Occupational Requirements Survey."] };
  const occupation = orsOccupation(input.soc);
  if (!occupation) {
    messages.push(`No ORS occupation code is on file for ${input.soc}.`);
    return { items: [], sources: [], messages };
  }
  const series = ORS_ITEMS.map((item) => ({
    item,
    seriesId: orsSeriesId(item.requirement, occupation.ors, item.estimate),
  }));
  const year = input.dataYear ? Number(input.dataYear) : new Date(input.now).getUTCFullYear();
  let points = new Map<string, AnnualPoint | null>();
  let reached = false;
  try {
    const result = await fetchBlsAnnual(series.map((entry) => entry.seriesId), {
      fetchImpl: input.fetchImpl,
      apiKey: input.apiKey,
      startYear: input.dataYear ? year : year - 2,
      endYear: year,
      year: input.dataYear ?? null,
    });
    points = result.points;
    messages.push(...result.messages.filter((message) => !/No Data Available/i.test(message)));
    reached = result.ok;
  } catch {
    messages.push("The Occupational Requirements Survey could not be reached.");
  }
  const table = new Map((input.rows ?? (snapshotFile.bls as SnapshotRow[])).map((row) => [row.seriesId, row]));
  const retrievedAt = new Date(input.now).toISOString();
  const items = series.map(({ item, seriesId }) => {
    const live = reached ? points.get(seriesId) : undefined;
    const liveForYear = live && (!input.dataYear || live.year === input.dataYear) ? live : undefined;
    const saved = table.get(seriesId);
    const savedForYear = saved && (!input.dataYear || saved.year === input.dataYear) ? saved : undefined;
    const useLive = Boolean(liveForYear);
    const useSaved = !useLive && Boolean(savedForYear);
    const source = makeSource({
      agency: "U.S. Bureau of Labor Statistics",
      dataset: "Occupational Requirements Survey",
      detail: `${occupation.title} (${input.soc}), ${item.label}`,
      referencePeriod: useLive && liveForYear ? `preliminary ${liveForYear.year}` : useSaved && savedForYear ? `preliminary ${savedForYear.year}` : null,
      url: blsSeriesUrl(seriesId),
      retrievedAt: useLive ? retrievedAt : null,
      origin: useLive ? "live" : useSaved ? "fallback" : "unavailable",
      cached: false,
      group: `ors|${input.soc}|${item.group}|${useLive && liveForYear ? liveForYear.year : savedForYear?.year ?? "none"}`,
    });
    const cited: Cited<number> = {
      value: useLive && liveForYear ? liveForYear.value : useSaved && savedForYear ? savedForYear.value : null,
      source,
    };
    return { item, cited };
  });
  return { items, sources: items.map((entry) => entry.cited.source), messages };
}
