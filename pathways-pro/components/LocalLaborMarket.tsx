"use client";

import { useMemo, useState } from "react";
import {
  STATE_FIPS,
  primarySoc,
  socsForDot,
  transferableOccupations,
} from "@/lib/labor-market";
import { type FilterResult, type JobRow, type VocationalProfile } from "@/lib/hypo-filter";

type Slice = {
  employment: number | null;
  p10: number | null;
  p25: number | null;
  median: number | null;
  p75: number | null;
  p90: number | null;
};

type AreaBlock = {
  areaType: string;
  areaCode: string;
  areaName: string;
  referenceYear: string | null;
  bySoc: Record<string, Slice>;
};

type Lookup = {
  source: string;
  referenceYear: string | null;
  period: string | null;
  notes: string[];
  national: AreaBlock | null;
  state: AreaBlock | null;
  metropolitan: AreaBlock | null;
};

type GeoView = "all" | "national" | "state" | "metropolitan";
type ListedJob = { dot: string; title: string; national: number | null };

const money = (value: number | null) =>
  value == null ? "Not published" : value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const count = (value: number | null) =>
  value == null ? "Not published" : value.toLocaleString("en-US");

export function LocalLaborMarket({
  profile,
  onLocation,
  results,
}: {
  profile: VocationalProfile;
  onLocation: (location: VocationalProfile["location"]) => void;
  results: FilterResult[];
}) {
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<GeoView>("all");
  const [sortBy, setSortBy] = useState<"national" | "title">("national");
  const place = profile.location;
  const transfer = useMemo(() => transferableOccupations(profile.pastWork), [profile.pastWork]);
  const canDo = useMemo(() => {
    const seen = new Set<string>();
    const list: JobRow[] = [];
    for (const result of results) {
      for (const job of result.otherWork) {
        if (!job.withinHypothetical || seen.has(job.dot)) continue;
        seen.add(job.dot);
        list.push(job);
      }
    }
    return list;
  }, [results]);

  async function resolveAndLookup() {
    setBusy(true);
    setStatus("");
    try {
      const socs = uniqueSocs(profile.pastWork.map((work) => work.dot), transfer.jobs, canDo);
      const response = await fetch("/api/labor-market", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          street: place.street,
          zip: place.zip,
          city: place.city,
          state: place.state,
          stateFips: place.stateFips,
          cbsa: place.cbsa,
          areaName: place.areaName,
          socs,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setStatus(payload.error || "Local lookup failed.");
        return;
      }
      if (payload.place) {
        onLocation({
          ...place,
          cbsa: payload.place.cbsa ?? place.cbsa,
          areaName: payload.place.areaName || place.areaName,
          county: payload.place.county || place.county,
        });
      }
      setLookup(payload);
      setStatus(socs.length ? `Looked up ${socs.length} SOC groups.` : "No SOC codes to look up.");
    } catch {
      setStatus("Local lookup could not be completed. National workbook counts are unchanged.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="local-labor-summary" className="saas-card space-y-3">
      <h3 className="text-lg font-semibold">Local labor market</h3>
      <p className="text-sm text-ink/65">
        The demo case has no street address. Chicago, Cook County, Illinois, ZIP 60601 is the sample location and can be changed. Add a street when you want the county and metro looked up from that address.
        Every local figure is BLS OEWS for the SOC group, which is broader than a DOT code. A blank wage means BLS did not publish it.
      </p>
      <div className="grid sm:grid-cols-3 lg:grid-cols-6 gap-2">
        <Field label="Street" value={place.street} onChange={(street) => onLocation({ ...place, street })} />
        <Field label="ZIP" value={place.zip} onChange={(zip) => onLocation({ ...place, zip })} />
        <Field label="City" value={place.city} onChange={(city) => onLocation({ ...place, city })} />
        <Field label="County" value={place.county} onChange={(county) => onLocation({ ...place, county })} />
        <Field label="State" value={place.state} onChange={(state) => onLocation({ ...place, state: state.toUpperCase().slice(0, 2), stateFips: STATE_FIPS[state.toUpperCase()] ?? place.stateFips })} />
        <Field label="CBSA" value={place.cbsa} onChange={(cbsa) => onLocation({ ...place, cbsa })} />
        <Field label="Area name" value={place.areaName} onChange={(areaName) => onLocation({ ...place, areaName })} />
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="grad-tealblue text-white font-semibold px-4 py-2 rounded-md text-sm" onClick={resolveAndLookup} disabled={busy}>
          {busy ? "Looking up…" : "Look up local market"}
        </button>
        <button type="button" className="px-4 py-2 rounded-md text-sm border border-ink/15" onClick={() => window.print()}>
          Print local summary
        </button>
      </div>
      <p className="text-xs text-ink/55">Workbook national DOT counts are shown for every occupation. One BLS lookup covers up to 12 SOC groups: past work, then transferable skills, then the largest national counts inside the hypotheticals.</p>
      <div className="flex flex-wrap gap-2 items-center text-sm">
        <span className="text-ink/60">View</span>
        {(["all", "national", "state", "metropolitan"] as GeoView[]).map((id) => (
          <button key={id} type="button" className={`px-3 py-1 rounded-md border ${view === id ? "bg-ink text-white border-ink" : "border-ink/15"}`} onClick={() => setView(id)}>
            {id === "all" ? "National, state, and metro" : id === "national" ? "National" : id === "state" ? "State" : "Local metro"}
          </button>
        ))}
        <label className="ml-2">
          Sort{" "}
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as "national" | "title")} className="border border-ink/15 rounded-md px-2 py-1">
            <option value="national">National job count</option>
            <option value="title">Title</option>
          </select>
        </label>
      </div>
      {status ? <p className="text-sm">{status}</p> : null}
      {lookup ? (
        <p className="text-sm">
          BLS source: {lookup.source}. Reference year: {lookup.period ?? "not returned"}.
          National area: {lookup.national?.areaName ?? "United States"}.
          State: {lookup.state?.areaName}. Metropolitan area: {lookup.metropolitan?.areaName ?? "not resolved"}.
        </p>
      ) : (
        <p className="text-sm text-ink/60">BLS national, state, and metro cells stay blank until you look up the market. Workbook national DOT counts are already filled in.</p>
      )}
      {lookup?.notes.map((note) => <p key={note} className="text-sm">{note}</p>)}
      {results.map((result) => (
        <article key={result.id} className="space-y-3 text-sm border-t border-ink/10 pt-3">
          <h4 className="font-semibold">{result.label}: national economy</h4>
          <p>
            {result.otherCount.toLocaleString("en-US")} occupations and {result.nationalTotal.toLocaleString("en-US")} jobs inside this hypothetical.
            Source: 2024 workbook national DOT estimates. This is the national-economy total for testimony. State and metro figures are not added to it.
          </p>
          <Group title="1. Past relevant work" jobs={result.pastWork.map((work) => ({ dot: work.dot, title: work.title, national: work.national }))} lookup={lookup} view={view} sortBy={sortBy} />
          <Group title="2. Work the client can do under this hypothetical" jobs={result.otherWork.filter((job) => job.withinHypothetical)} lookup={lookup} view={view} sortBy={sortBy} />
          <div>
            <h4 className="font-semibold">3. Transferable-skills occupations</h4>
            <p className="text-ink/70">{transfer.note}</p>
            <Group title="" jobs={transfer.jobs} lookup={lookup} view={view} sortBy={sortBy} />
          </div>
        </article>
      ))}
    </section>
  );
}

function uniqueSocs(pastDots: string[], transfer: JobRow[], canDo: JobRow[]): string[] {
  const ranked = [...canDo].sort((a, b) => (b.national ?? 0) - (a.national ?? 0));
  const ordered = [...pastDots, ...transfer.map((job) => job.dot), ...ranked.map((job) => job.dot)];
  const socs: string[] = [];
  for (const dot of ordered) {
    const soc = primarySoc(dot)?.soc;
    if (!soc || socs.includes(soc)) continue;
    socs.push(soc);
    if (socs.length === 12) break;
  }
  return socs;
}

function Group({
  title,
  jobs,
  lookup,
  view,
  sortBy,
}: {
  title: string;
  jobs: ListedJob[];
  lookup: Lookup | null;
  view: GeoView;
  sortBy: "national" | "title";
}) {
  if (!title && jobs.length === 0) return null;
  const ordered = [...jobs].sort((a, b) =>
    sortBy === "title" ? a.title.localeCompare(b.title) : (b.national ?? -1) - (a.national ?? -1),
  );
  const areas = (
    [
      ["national", "National", lookup?.national ?? null],
      ["state", "State", lookup?.state ?? null],
      ["metropolitan", "Metro", lookup?.metropolitan ?? null],
    ] as const
  ).filter(([id]) => view === "all" || view === id);
  return (
    <div>
      {title ? <h4 className="font-semibold">{title}</h4> : null}
      {ordered.length === 0 ? <p className="text-ink/55">None.</p> : (
        <div className="overflow-x-auto max-h-80 mt-1">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-ink/15">
                <th className="py-1 pr-3">Occupation</th>
                <th className="py-1 pr-3">National DOT jobs, 2024 workbook</th>
                {areas.map(([id, label]) => <th key={id} className="py-1 pr-3">{label} OEWS</th>)}
              </tr>
            </thead>
            <tbody>
              {ordered.map((job) => {
                const links = job.dot ? socsForDot(job.dot) : [];
                const soc = links[0];
                return (
                  <tr key={`${title}-${job.dot}-${job.title}`} className="border-b border-ink/5 align-top">
                    <td className="py-1 pr-3">
                      {job.title}{job.dot ? ` · DOT ${job.dot}` : ""}
                      {soc ? <div className="text-ink/55">SOC {soc.soc}. Broader than this DOT, so OEWS counts are estimates.{links.length > 1 ? ` Also ${links.slice(1).map((item) => item.soc).join(", ")}.` : ""}</div> : <div className="text-ink/55">No public O*NET-SOC crosswalk.</div>}
                    </td>
                    <td className="py-1 pr-3">{job.national == null ? "Not in workbook" : job.national.toLocaleString("en-US")}</td>
                    {areas.map(([id, label, area]) => (
                      <td key={id} className="py-1 pr-3"><AreaCell label={label} area={area} soc={soc?.soc ?? ""} lookedUp={Boolean(lookup)} /></td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function AreaCell({ label, area, soc, lookedUp }: { label: string; area: AreaBlock | null; soc: string; lookedUp: boolean }) {
  if (!lookedUp) return <span>Not looked up</span>;
  if (!area) return <span>{label}: not resolved.</span>;
  if (!soc) return <span>Not requested</span>;
  const slice = area.bySoc[soc];
  if (!slice) return <span>{area.areaName}: not in this lookup.</span>;
  return (
    <span>
      {area.areaName}, {area.referenceYear ?? "year not returned"}: employment {count(slice.employment)}; annual wages 10th {money(slice.p10)}, 25th {money(slice.p25)}, median {money(slice.median)}, 75th {money(slice.p75)}, 90th {money(slice.p90)}.
    </span>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-xs">
      <span className="block uppercase tracking-wider text-ink/55 mb-1">{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} className="w-full bg-white border border-ink/15 rounded-md px-2 py-1.5 text-sm" />
    </label>
  );
}

