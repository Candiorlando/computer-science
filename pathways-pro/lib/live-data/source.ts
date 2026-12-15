// One government source. Add a loader under lib/live-data and include it in
// sourceLoaders in load.ts. Each cited number keeps the specific series or
// table URL; the References section de-duplicates by `group`.

export type DataOrigin = "live" | "fallback" | "static" | "unavailable";

export type SourceRecord = {
  id: string;
  agency: string;
  dataset: string;
  detail: string;
  referencePeriod: string | null;
  url: string;
  retrievedAt: string | null;
  origin: DataOrigin;
  cached: boolean;
  /** Bibliography key. Records that share a group become one reference. */
  group: string;
};

export type Cited<T> = {
  value: T | null;
  source: SourceRecord;
};

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function blsSeriesUrl(seriesId: string): string {
  return `https://data.bls.gov/timeseries/${seriesId}`;
}

export function makeSource(input: Omit<SourceRecord, "id" | "group"> & { group?: string }): SourceRecord {
  const group = input.group ?? [input.agency, input.dataset, input.detail, input.referencePeriod ?? "", input.url].join("|");
  return {
    ...input,
    group,
    id: group,
  };
}

export function bibliography(records: SourceRecord[]): SourceRecord[] {
  const map = new Map<string, SourceRecord>();
  for (const record of records) {
    const current = map.get(record.group);
    map.set(record.group, current ? preferSource(current, record) : record);
  }
  return [...map.values()];
}

function preferSource(current: SourceRecord, next: SourceRecord): SourceRecord {
  if (current.origin === "unavailable" && next.origin !== "unavailable") return next;
  if (next.origin === "unavailable") return current;
  const currentEmployment = current.url.endsWith("01");
  const nextEmployment = next.url.endsWith("01");
  if (nextEmployment && !currentEmployment) return next;
  return current;
}

export function formatRetrieved(iso: string | null): string {
  if (!iso) return "date not recorded";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "date not recorded";
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
}

export function originLabel(source: SourceRecord): string {
  if (source.origin === "static") return "Static release";
  if (source.origin === "unavailable") return "Not available";
  if (source.origin === "fallback" && source.cached) return "Bundled snapshot, served from cache";
  if (source.origin === "fallback") return "Bundled snapshot";
  if (source.cached) return "Live retrieval, served from the 24-hour cache";
  return "Live retrieval";
}

/** Vocational-expert citation: agency, dataset, period, retrieval date, URL. */
export function formatReference(source: SourceRecord): string {
  const period = source.referencePeriod ? ` (${source.referencePeriod})` : "";
  const retrieved = source.retrievedAt
    ? `Retrieved ${formatRetrieved(source.retrievedAt)}`
    : "Retrieval date not recorded";
  return `${source.agency}. ${source.dataset}: ${source.detail}${period}. ${retrieved}, from ${source.url}. ${originLabel(source)}.`;
}

export function formatReferences(records: SourceRecord[]): string {
  return bibliography(records).map((source, index) => `${index + 1}. ${formatReference(source)}`).join("\n");
}

const DOT_URL = "https://www.dol.gov/agencies/oalj/topics/libraries/LIBDOT";
const SSA_URL = "https://www.ssa.gov/appeals/public_experts/experts_vocational.html";

export function staticFilterSources(): SourceRecord[] {
  return [
    makeSource({
      agency: "U.S. Department of Labor",
      dataset: "Dictionary of Occupational Titles",
      detail: "Revised fourth edition, static classification used for DOT code, title, SVP, and strength",
      referencePeriod: "1991",
      url: DOT_URL,
      retrievedAt: null,
      origin: "static",
      cached: false,
      group: "dot|1991",
    }),
    makeSource({
      agency: "Pathways Pro case workbook",
      dataset: "National DOT employment estimates",
      detail: "Bundled DOT-level national counts used by the hypothetical filter. These are not a live BLS series. Live OEWS employment is listed separately.",
      referencePeriod: "2024 workbook",
      url: DOT_URL,
      retrievedAt: null,
      origin: "static",
      cached: false,
      group: "workbook|2024",
    }),
    makeSource({
      agency: "Social Security Administration",
      dataset: "Vocational expert handbook",
      detail: "Public description of vocational expert testimony. Not a job-count series.",
      referencePeriod: null,
      url: SSA_URL,
      retrievedAt: null,
      origin: "static",
      cached: false,
      group: "ssa|ve",
    }),
  ];
}
