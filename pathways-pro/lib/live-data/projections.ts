import snapshotFile from "../../data/live-snapshot.json";
import { socSeriesCode } from "../labor-market";
import type { FetchLike } from "./bls";
import { makeSource, type Cited, type SourceRecord } from "./source";

const OOH_URL = "https://www.bls.gov/ooh/";
const OOH_PAGES: Record<string, string> = {
  "41-2011": "https://www.bls.gov/ooh/sales/cashiers.htm",
};
const EMP_URL = "https://www.bls.gov/emp/tables/occupational-projections-and-characteristics.htm";

export type ProjectionRow = {
  soc: string;
  baseYear: string;
  projYear: string;
  base: number;
  projected: number;
  change: number;
  percentChange: number;
  openings: number;
};

type FeedRow = {
  OccCode?: string;
  Title?: string;
  Base?: string;
  Projected?: string;
  Change?: string;
  PercentChange?: string;
  AvgAnnualOpenings?: string;
  BaseYear?: string;
  ProjYear?: string;
  StateURL?: string;
  STFIPS?: string;
};

const bundled = snapshotFile.projections as ProjectionRow[];

export function parseProjectionRows(body: unknown): ProjectionRow[] {
  const rows = (body as { rows?: FeedRow[] } | null)?.rows ?? [];
  const parsed: ProjectionRow[] = [];
  for (const row of rows) {
    if (String(row.STFIPS ?? "0").trim() !== "0") continue;
    const soc = (row.OccCode ?? "").trim();
    const base = Number(row.Base);
    const projected = Number(row.Projected);
    const change = Number(row.Change);
    const percentChange = Number(row.PercentChange);
    const openings = Number(row.AvgAnnualOpenings);
    if (!soc || [base, projected, change, percentChange, openings].some((value) => !Number.isFinite(value))) continue;
    parsed.push({
      soc,
      baseYear: String(row.BaseYear ?? ""),
      projYear: String(row.ProjYear ?? ""),
      base,
      projected,
      change,
      percentChange,
      openings,
    });
  }
  return parsed;
}

export async function loadProjections(input: {
  socs: string[];
  fetchImpl: FetchLike;
  now: number;
  rows?: ProjectionRow[];
}): Promise<{ bySoc: Record<string, { base: Cited<number>; projected: Cited<number>; percentChange: Cited<number>; openings: Cited<number> }>; sources: SourceRecord[]; messages: string[] }> {
  const messages: string[] = [];
  const wanted = [...new Set(input.socs.map((soc) => socSeriesCode(soc)?.replace(/(\d{2})(\d{4})/, "$1-$2")).filter(Boolean) as string[])];
  const found = new Map<string, ProjectionRow>();
  let reached = false;
  if (wanted.length) {
    try {
      const response = await input.fetchImpl(
        `https://public.projectionscentral.org/Projections/LongTermRestJson/00/${wanted.join("+")}`,
        { method: "GET" },
      );
      if (!response.ok) messages.push(`Employment projections responded ${response.status}.`);
      else {
        const rows = parseProjectionRows(await response.json());
        for (const row of rows) found.set(row.soc, row);
        reached = true;
      }
    } catch {
      messages.push("BLS employment projections could not be reached.");
    }
  }
  const saved = new Map((input.rows ?? bundled).map((row) => [row.soc, row]));
  const retrievedAt = new Date(input.now).toISOString();
  const bySoc: Record<string, { base: Cited<number>; projected: Cited<number>; percentChange: Cited<number>; openings: Cited<number> }> = {};
  const sources: SourceRecord[] = [];
  for (const soc of wanted) {
    const live = reached ? found.get(soc) : undefined;
    const row = live ?? saved.get(soc);
    const origin = live ? "live" as const : row ? "fallback" as const : "unavailable" as const;
    const period = row?.baseYear && row.projYear ? `${row.baseYear}–${row.projYear}` : null;
    const source = makeSource({
      agency: "U.S. Bureau of Labor Statistics",
      dataset: "Occupational Outlook Handbook",
      detail: `Job outlook for ${soc}. The figures are the national BLS Employment Projections, ${EMP_URL}`,
      referencePeriod: period,
      url: OOH_PAGES[soc] ?? OOH_URL,
      retrievedAt: live ? retrievedAt : null,
      origin,
      cached: false,
      group: `ooh|${soc}|${period ?? "none"}`,
    });
    const cite = (value: number | null): Cited<number> => ({ value: row ? value : null, source });
    bySoc[soc] = {
      base: cite(row?.base ?? null),
      projected: cite(row?.projected ?? null),
      percentChange: cite(row?.percentChange ?? null),
      openings: cite(row?.openings ?? null),
    };
    sources.push(source);
  }
  return { bySoc, sources, messages };
}
