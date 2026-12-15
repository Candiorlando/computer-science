// To add a government source: write a loader next to this file and call it
// from buildReport. Each loader returns cited values plus SourceRecords.
// The bibliography de-duplicates those records.

import { stateName } from "../labor-market-areas";
import { withCache } from "./cache";
import type { FetchLike } from "./bls";
import { loadCbp } from "./cbp";
import { loadCes } from "./ces";
import { loadOews, type OewsArea, type SnapshotRow } from "./oews";
import { loadOrs, type OrsItem } from "./ors";
import { loadProjections, type ProjectionRow } from "./projections";
import { bibliography, staticFilterSources, type Cited, type SourceRecord } from "./source";

export type LiveReport = {
  notes: string[];
  access: { bls: "registered" | "keyless"; census: "registered" | "missing" };
  dot: SourceRecord;
  derivedDot: SourceRecord;
  national: OewsArea | null;
  state: OewsArea | null;
  metropolitan: OewsArea | null;
  ors: { item: OrsItem; cited: Cited<number> }[];
  outlook: Record<string, { base: Cited<number>; projected: Cited<number>; percentChange: Cited<number>; openings: Cited<number> }>;
  ces: Cited<number>;
  cbp: Cited<number>;
  references: SourceRecord[];
  retrievedAt: string;
  cached: boolean;
};

export type LiveQuery = {
  stateFips: string;
  cbsa: string | null;
  areaName: string;
  socs: string[];
  dots: string[];
  refresh: boolean;
  dataYear?: string | null;
};

export async function loadHypoSources(
  query: LiveQuery,
  deps: {
    fetchImpl: FetchLike;
    now: number;
    env: { BLS_API_KEY?: string; CENSUS_API_KEY?: string };
    oewsRows?: SnapshotRow[];
    projectionRows?: ProjectionRow[];
  },
): Promise<LiveReport> {
  const registered = Boolean(deps.env.BLS_API_KEY);
  const socs = (registered ? query.socs : query.socs.slice(0, 3)).filter(Boolean);
  const key = JSON.stringify({
    socs,
    dots: query.dots,
    stateFips: query.stateFips,
    cbsa: query.cbsa,
    areaName: query.areaName,
    bls: registered,
    census: Boolean(deps.env.CENSUS_API_KEY),
    dataYear: query.dataYear ?? null,
  });
  const hit = await withCache(key, query.refresh, deps.now, () => buildReport({ ...query, socs }, deps, registered));
  return {
    ...hit.value,
    cached: hit.cached,
    retrievedAt: hit.retrievedAt,
    references: hit.value.references.map((source) => ({
      ...source,
      cached: hit.cached && source.origin !== "static" && source.origin !== "derived" ? true : source.cached,
    })),
  };
}

async function buildReport(
  query: LiveQuery & { socs: string[] },
  deps: {
    fetchImpl: FetchLike;
    now: number;
    env: { BLS_API_KEY?: string; CENSUS_API_KEY?: string };
    oewsRows?: SnapshotRow[];
    projectionRows?: ProjectionRow[];
  },
  registered: boolean,
): Promise<LiveReport> {
  const state = stateName(query.stateFips);
  const [oews, ors, outlook, ces, cbp] = await Promise.all([
    loadOews({
      socs: query.socs,
      stateFips: query.stateFips,
      stateName: state,
      cbsa: query.cbsa,
      areaName: query.areaName,
      fetchImpl: deps.fetchImpl,
      apiKey: deps.env.BLS_API_KEY,
      now: deps.now,
      rows: deps.oewsRows,
      dataYear: query.dataYear ?? null,
    }),
    loadOrs({
      soc: query.socs[0] ?? null,
      fetchImpl: deps.fetchImpl,
      apiKey: deps.env.BLS_API_KEY,
      now: deps.now,
      rows: deps.oewsRows,
      dataYear: query.dataYear ?? null,
    }),
    loadProjections({
      socs: query.socs.slice(0, 3),
      fetchImpl: deps.fetchImpl,
      now: deps.now,
      rows: deps.projectionRows,
    }),
    loadCes({ fetchImpl: deps.fetchImpl, apiKey: deps.env.BLS_API_KEY, now: deps.now }),
    loadCbp({
      stateFips: query.stateFips,
      stateName: state,
      fetchImpl: deps.fetchImpl,
      apiKey: deps.env.CENSUS_API_KEY,
      now: deps.now,
    }),
  ]);
  const fixed = staticFilterSources();
  const references = bibliography([
    ...fixed,
    ...oews.sources,
    ...ors.sources,
    ...outlook.sources,
    ...ces.sources,
    ...cbp.sources,
  ]);
  if (!oews.messages.some((note) => note.includes("Puerto Rico"))) {
    oews.messages.push("National OEWS is the BLS United States series. Puerto Rico is published separately and is not added.");
  }
  return {
    notes: [...oews.messages, ...ors.messages, ...outlook.messages, ...ces.messages, ...cbp.messages],
    access: { bls: registered ? "registered" : "keyless", census: deps.env.CENSUS_API_KEY ? "registered" : "missing" },
    dot: fixed[0]!,
    derivedDot: fixed.find((source) => source.origin === "derived")!,
    national: oews.areas.national,
    state: oews.areas.state,
    metropolitan: oews.areas.metropolitan,
    ors: ors.items,
    outlook: outlook.bySoc,
    ces: ces.employment,
    cbp: cbp.employment,
    references,
    retrievedAt: new Date(deps.now).toISOString(),
    cached: false,
  };
}
