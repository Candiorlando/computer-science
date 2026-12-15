// To add a government source: write a loader next to this file and call it
// from buildReport. Each loader returns cited values plus SourceRecords.
// The bibliography de-duplicates those records.

import { stateName } from "../labor-market-areas";
import { withCache } from "./cache";
import type { FetchLike } from "./bls";
import { loadOews, type OewsArea, type SnapshotRow } from "./oews";
import { loadOnet, onetAuth, type OnetAuth, type OnetOccupation } from "./onet";
import { loadOrs, type OrsItem } from "./ors";
import { loadProjections, type ProjectionRow } from "./projections";
import { bibliography, staticFilterSources, type Cited, type SourceRecord } from "./source";

export type LiveReport = {
  notes: string[];
  access: { bls: "registered" | "keyless"; onet: OnetAuth["mode"] };
  dot: SourceRecord;
  workbook: SourceRecord;
  method: SourceRecord;
  national: OewsArea | null;
  state: OewsArea | null;
  metropolitan: OewsArea | null;
  onet: OnetOccupation | null;
  ors: { item: OrsItem; cited: Cited<number> }[];
  projections: Record<string, { base: Cited<number>; projected: Cited<number>; percentChange: Cited<number>; openings: Cited<number> }>;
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
};

export async function loadHypoSources(
  query: LiveQuery,
  deps: {
    fetchImpl: FetchLike;
    now: number;
    env: { BLS_API_KEY?: string; ONET_API_KEY?: string; ONET_USERNAME?: string; ONET_PASSWORD?: string };
    oewsRows?: SnapshotRow[];
    projectionRows?: ProjectionRow[];
  },
): Promise<LiveReport> {
  const auth = onetAuth(deps.env);
  const registered = Boolean(deps.env.BLS_API_KEY);
  const socs = (registered ? query.socs : query.socs.slice(0, 3)).filter(Boolean);
  const key = JSON.stringify({
    socs,
    dots: query.dots,
    stateFips: query.stateFips,
    cbsa: query.cbsa,
    areaName: query.areaName,
    bls: registered,
    onet: auth.mode,
  });
  const hit = await withCache(key, query.refresh, deps.now, () => buildReport({ ...query, socs }, deps, auth, registered));
  return {
    ...hit.value,
    cached: hit.cached,
    retrievedAt: hit.retrievedAt,
    references: hit.value.references.map((source) => ({ ...source, cached: hit.cached && source.origin !== "static" ? true : source.cached })),
  };
}

async function buildReport(
  query: LiveQuery & { socs: string[] },
  deps: {
    fetchImpl: FetchLike;
    now: number;
    env: { BLS_API_KEY?: string };
    oewsRows?: SnapshotRow[];
    projectionRows?: ProjectionRow[];
  },
  auth: OnetAuth,
  registered: boolean,
): Promise<LiveReport> {
  const state = stateName(query.stateFips);
  const [oews, ors, projections, onet] = await Promise.all([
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
    }),
    loadOrs({
      soc: query.socs[0] ?? null,
      fetchImpl: deps.fetchImpl,
      apiKey: deps.env.BLS_API_KEY,
      now: deps.now,
      rows: deps.oewsRows,
    }),
    loadProjections({
      socs: query.socs.slice(0, 3),
      fetchImpl: deps.fetchImpl,
      now: deps.now,
      rows: deps.projectionRows,
    }),
    loadOnet({
      soc: query.socs[0] ?? null,
      dots: query.dots,
      fetchImpl: deps.fetchImpl,
      auth,
      now: deps.now,
    }),
  ]);
  const fixed = staticFilterSources();
  const references = bibliography([
    ...fixed,
    ...oews.sources,
    ...ors.sources,
    ...projections.sources,
    ...onet.sources,
  ]);
  return {
    notes: [...oews.messages, ...ors.messages, ...projections.messages, ...onet.messages],
    access: { bls: registered ? "registered" : "keyless", onet: auth.mode },
    dot: fixed[0]!,
    workbook: fixed[1]!,
    method: fixed[2]!,
    national: oews.areas.national,
    state: oews.areas.state,
    metropolitan: oews.areas.metropolitan,
    onet: onet.occupation,
    ors: ors.items,
    projections: projections.bySoc,
    references,
    retrievedAt: new Date(deps.now).toISOString(),
    cached: false,
  };
}
