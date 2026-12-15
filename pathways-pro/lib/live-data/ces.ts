import { fetchBlsAnnual, type FetchLike } from "./bls";
import { blsSeriesUrl, makeSource, type Cited, type SourceRecord } from "./source";

const SERIES_ID = "CEU0000000001";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export async function loadCes(input: {
  fetchImpl: FetchLike;
  apiKey?: string;
  now: number;
}): Promise<{ employment: Cited<number>; sources: SourceRecord[]; messages: string[] }> {
  const year = new Date(input.now).getUTCFullYear();
  const messages = ["CES is a baseline only. It has no occupational detail and is not a DOT or SOC job count. The figure is total nonfarm employment in thousands, not seasonally adjusted."];
  let value: number | null = null;
  let period: string | null = null;
  let reached = false;
  try {
    const result = await fetchBlsAnnual([SERIES_ID], {
      fetchImpl: input.fetchImpl,
      apiKey: input.apiKey,
      startYear: year - 1,
      endYear: year,
      monthly: true,
    });
    messages.push(...result.messages.filter((message) => !/No Data Available/i.test(message)));
    const point = result.points.get(SERIES_ID);
    if (result.ok && point) {
      value = point.value;
      const month = Number(point.period?.slice(1) ?? "");
      period = month ? `${MONTHS[month - 1] ?? ""} ${point.year}`.trim() : `${point.year}`;
      reached = true;
    }
  } catch {
    messages.push("Current Employment Statistics could not be reached.");
  }
  const source = makeSource({
    agency: "U.S. Bureau of Labor Statistics",
    dataset: "Current Employment Statistics",
    detail: "Total nonfarm employment, thousands of jobs, not seasonally adjusted. Baseline only. No occupational detail.",
    referencePeriod: period,
    url: reached ? blsSeriesUrl(SERIES_ID) : "https://www.bls.gov/ces/",
    retrievedAt: reached ? new Date(input.now).toISOString() : null,
    origin: reached ? "live" : "unavailable",
    cached: false,
    group: `ces|national|${period ?? "none"}`,
  });
  return { employment: { value, source }, sources: [source], messages };
}
