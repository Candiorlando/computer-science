import type { FetchLike } from "./bls";
import { makeSource, type Cited, type SourceRecord } from "./source";

export function parseCbp(body: unknown): { name: string; employment: number; establishments: number } | null {
  if (!Array.isArray(body) || body.length < 2 || !Array.isArray(body[1])) return null;
  const header = body[0] as string[];
  const row = body[1] as string[];
  const employment = Number(row[header.indexOf("EMP")]);
  const establishments = Number(row[header.indexOf("ESTAB")]);
  const name = String(row[header.indexOf("NAME")] ?? "");
  if (!Number.isFinite(employment)) return null;
  return { name, employment, establishments: Number.isFinite(establishments) ? establishments : 0 };
}

export async function loadCbp(input: {
  stateFips: string;
  stateName: string;
  fetchImpl: FetchLike;
  apiKey?: string;
  now: number;
}): Promise<{ employment: Cited<number>; sources: SourceRecord[]; messages: string[] }> {
  const messages: string[] = [];
  if (!input.apiKey) {
    messages.push("CENSUS_API_KEY is not set, so County Business Patterns is not available. Register at https://api.census.gov/data/key_signup.html");
    const source = cbpSource(input.stateName, null, null, "unavailable");
    return { employment: { value: null, source }, sources: [source], messages };
  }
  const retrievedAt = new Date(input.now).toISOString();
  for (const year of [2023, 2022]) {
    try {
      const response = await input.fetchImpl(
        `https://api.census.gov/data/${year}/cbp?get=NAME,EMP,ESTAB&for=state:${input.stateFips}&NAICS2017=00&key=${encodeURIComponent(input.apiKey)}`,
        { method: "GET" },
      );
      if (!response.ok) continue;
      const parsed = parseCbp(await response.json());
      if (!parsed) continue;
      const source = cbpSource(parsed.name || input.stateName, String(year), retrievedAt, "live");
      messages.push("County Business Patterns is all-industry employment for the state. It is not an occupation count.");
      return { employment: { value: parsed.employment, source }, sources: [source], messages };
    } catch {
      continue;
    }
  }
  messages.push("County Business Patterns did not return a published employment figure.");
  const source = cbpSource(input.stateName, null, null, "unavailable");
  return { employment: { value: null, source }, sources: [source], messages };
}

function cbpSource(place: string, year: string | null, retrievedAt: string | null, origin: "live" | "unavailable"): SourceRecord {
  return makeSource({
    agency: "U.S. Census Bureau",
    dataset: "County Business Patterns",
    detail: `${place}, all industries. Not an occupation count.`,
    referencePeriod: year,
    url: "https://www.census.gov/programs-surveys/cbp.html",
    retrievedAt,
    origin,
    cached: false,
    group: `cbp|${place}|${year ?? "none"}`,
  });
}
