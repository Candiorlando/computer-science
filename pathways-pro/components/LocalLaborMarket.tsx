"use client";

import { useMemo, useState } from "react";
import {
  STATE_FIPS,
  primarySoc,
  socsForDot,
  transferableOccupations,
} from "@/lib/labor-market";
import { lookupJob, type FilterResult, type JobRow, type VocationalProfile } from "@/lib/hypo-filter";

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
  state: AreaBlock | null;
  metropolitan: AreaBlock | null;
};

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
      <p className="text-xs text-ink/55">One lookup covers up to 12 SOC groups, past work first, then transferable skills, then work inside the hypotheticals.</p>
      {status ? <p className="text-sm">{status}</p> : null}
      {lookup && (
        <div className="space-y-4 text-sm">
          <p>
            Source: {lookup.source}. Reference year: {lookup.period ?? "not returned"}.
            State: {lookup.state?.areaName}. Metropolitan area: {lookup.metropolitan?.areaName ?? "not resolved"}.
          </p>
          {lookup.notes.map((note) => <p key={note}>{note}</p>)}
          <Group title="1. Past relevant work" jobs={profile.pastWork.map((work) => ({ dot: work.dot, title: work.title, svp: work.svp, strength: work.exertionGenerally, national: lookupJob(work.dot)?.national ?? null }))} lookup={lookup} />
          <Group title="2. Work inside the hypotheticals" jobs={canDo} lookup={lookup} />
          <div>
            <h4 className="font-semibold">3. Transferable-skills occupations</h4>
            <p className="text-ink/70">{transfer.note}</p>
            <Group title="" jobs={transfer.jobs} lookup={lookup} />
          </div>
        </div>
      )}
    </section>
  );
}

function uniqueSocs(pastDots: string[], transfer: JobRow[], canDo: JobRow[]): string[] {
  const ordered = [...pastDots, ...transfer.map((job) => job.dot), ...canDo.map((job) => job.dot)];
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
}: {
  title: string;
  jobs: { dot: string; title: string; svp?: number; strength?: string; national: number | null }[];
  lookup: Lookup;
}) {
  if (!title && jobs.length === 0) return null;
  return (
    <div>
      {title ? <h4 className="font-semibold">{title}</h4> : null}
      {jobs.length === 0 ? <p className="text-ink/55">None.</p> : (
        <ul className="space-y-2 mt-1">
          {jobs.slice(0, 12).map((job) => {
            const links = job.dot ? socsForDot(job.dot) : [];
            const soc = links[0];
            return (
              <li key={`${title}-${job.dot}-${job.title}`}>
                <div>{job.title}{job.dot ? ` · DOT ${job.dot}` : ""}{job.national != null ? ` · 2024 workbook national DOT count ${job.national.toLocaleString("en-US")}` : ""}</div>
                {soc ? (
                  <div className="text-xs text-ink/70">
                    SOC {soc.soc} {soc.title}. This DOT maps to that broader SOC group, so local counts are SOC estimates, not DOT counts.
                    {links.length > 1 ? ` Also mapped to ${links.slice(1).map((item) => item.soc).join(", ")}.` : ""}
                    <AreaLine label="State" area={lookup.state} soc={soc.soc} />
                    <AreaLine label="Metro" area={lookup.metropolitan} soc={soc.soc} />
                  </div>
                ) : (
                  <div className="text-xs text-ink/55">No public O*NET-SOC crosswalk for this DOT. Local OEWS was not requested.</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function AreaLine({ label, area, soc }: { label: string; area: AreaBlock | null; soc: string }) {
  if (!area) return <div>{label}: not resolved.</div>;
  const slice = area.bySoc[soc];
  if (!slice) return <div>{label} ({area.areaName}): not in this lookup.</div>;
  return (
    <div>
      {label} {area.areaName}, {area.referenceYear ?? "year not returned"}: employment {count(slice.employment)}; annual wages 10th {money(slice.p10)}, 25th {money(slice.p25)}, median {money(slice.median)}, 75th {money(slice.p75)}, 90th {money(slice.p90)}.
    </div>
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

