// One government source. Add a loader under lib/live-data and include it in
// sourceLoaders in load.ts. Each cited number keeps the specific series or
// table URL; the References section de-duplicates by `group`.

export type DataOrigin = "live" | "fallback" | "static" | "derived" | "unavailable";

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
  if (source.origin === "derived") return "Derived estimate, not a BLS-published DOT count";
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

export const DOT_URL = "https://www.dol.gov/agencies/oalj/PUBLIC/DOT/REFERENCES/DOTPARTS";

export function staticFilterSources(): SourceRecord[] {
  return [
    makeSource({
      agency: "U.S. Department of Labor",
      dataset: "Dictionary of Occupational Titles",
      detail: "Revised fourth edition. Official DOL copy. Codes, titles, and SVP definitions. Not an employment count.",
      referencePeriod: "1991",
      url: DOT_URL,
      retrievedAt: null,
      origin: "static",
      cached: false,
      group: "dot|1991",
    }),
    makeSource({
      agency: "U.S. Department of Labor",
      dataset: "Selected Characteristics of Occupations Defined in the Revised Dictionary of Occupational Titles",
      detail: "Physical demands, environmental conditions, and SVP for DOT occupations. Static print edition. A separate official SCO web URL was not verified, so the citation names the 1993 edition.",
      referencePeriod: "1993",
      url: DOT_URL,
      retrievedAt: null,
      origin: "static",
      cached: false,
      group: "sco|1993",
    }),
    makeSource({
      agency: "U.S. Bureau of Labor Statistics",
      dataset: "Standard Occupational Classification",
      detail: "2018 SOC bridge from a DOT title to the SOC group used by OEWS and ORS. One SOC group usually contains many DOT titles. BLS does not publish a count for each DOT code.",
      referencePeriod: "2018 SOC",
      url: "https://www.bls.gov/soc/",
      retrievedAt: null,
      origin: "static",
      cached: false,
      group: "soc|2018",
    }),
    makeSource({
      agency: "U.S. Census Bureau",
      dataset: "North American Industry Classification System",
      detail: "Industry classification used with OEWS industry data. Not an occupation count.",
      referencePeriod: "2022 NAICS",
      url: "https://www.census.gov/naics/",
      retrievedAt: null,
      origin: "static",
      cached: false,
      group: "naics|2022",
    }),
    makeSource({
      agency: "Pathways Pro",
      dataset: "Derived DOT-level employment estimate",
      detail: "Existing workbook method. Inputs are the live SOC-level OEWS employment, the 2018 SOC crosswalk, and the allocation already stored for that DOT title. This is not a BLS-published DOT count and is not added to the SOC total.",
      referencePeriod: "workbook allocation",
      url: "https://www.bls.gov/oes/",
      retrievedAt: null,
      origin: "derived",
      cached: false,
      group: "derived-dot|workbook",
    }),
    makeSource({
      agency: "Social Security Administration",
      dataset: "Vocational Expert Handbook",
      detail: "January 2025 edition. Policy citation for reliable job information and for explaining ORS lifting. Not a job-count dataset.",
      referencePeriod: "January 2025",
      url: "https://www.ssa.gov/appeals/public_experts/experts_vocational.html",
      retrievedAt: null,
      origin: "static",
      cached: false,
      group: "ssa|ve-handbook-2025",
    }),
    makeSource({
      agency: "Social Security Administration",
      dataset: "SSR 24-3p",
      detail: "Policy citation requiring the vocational expert to identify sources and explain the job-number method. Not a job-count dataset.",
      referencePeriod: "effective January 6, 2025",
      url: "https://www.ssa.gov/OP_Home/rulings/di/02/SSR2024-03-di-02.html",
      retrievedAt: null,
      origin: "static",
      cached: false,
      group: "ssa|ssr-24-3p",
    }),
    makeSource({
      agency: "Social Security Administration",
      dataset: "EM-24027 REV",
      detail: "Policy citation on semi-obsolete or isolated DOT occupations. Not a job-count dataset.",
      referencePeriod: null,
      url: "https://secure.ssa.gov/apps10/reference.nsf/links/06212024021759PM",
      retrievedAt: null,
      origin: "static",
      cached: false,
      group: "ssa|em-24027",
    }),
    makeSource({
      agency: "Social Security Administration",
      dataset: "EM-21065 REV 2",
      detail: "Policy citation. O*NET exertional, aptitude, and temperament data are not used in this filter. Not a job-count dataset.",
      referencePeriod: null,
      url: "https://www.ssa.gov/OP_Home/rulings/rulings.html",
      retrievedAt: null,
      origin: "static",
      cached: false,
      group: "ssa|em-21065",
    }),
  ];
}
