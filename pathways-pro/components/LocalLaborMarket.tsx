"use client";

import { useEffect, useMemo, useState } from "react";
import {
  STATE_FIPS,
  primarySoc,
  socsForDot,
  transferableOccupations,
} from "@/lib/labor-market";
import type { LiveReport } from "@/lib/live-data/load";
import { formatReference, formatRetrieved, originLabel, type Cited } from "@/lib/live-data/source";
import { type FilterResult, type JobRow, type VocationalProfile } from "@/lib/hypo-filter";

type GeoView = "all" | "national" | "state" | "metropolitan";
type ListedJob = { dot: string; title: string; national: number | null };

const money = (value: number | null) =>
  value == null ? "not available" : value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const count = (value: number | null) =>
  value == null ? "not available" : value.toLocaleString("en-US");

export function LocalLaborMarket({
  profile,
  onLocation,
  onReport,
  results,
}: {
  profile: VocationalProfile;
  onLocation: (location: VocationalProfile["location"]) => void;
  onReport?: (report: LiveReport | null) => void;
  results: FilterResult[];
}) {
  const [report, setReport] = useState<LiveReport | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<GeoView>("all");
  const sortBy = "national" as const;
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
  const pastDots = profile.pastWork.map((work) => work.dot).filter(Boolean);
  const lookupKey = [profile.caseId, place.zip, place.state, place.stateFips, place.cbsa, pastDots.join(",")].join("|");

  async function resolveAndLookup(refresh: boolean) {
    setBusy(true);
    setStatus(refresh ? "Refreshing government sources…" : "");
    try {
      const socs = uniqueSocs(pastDots, transfer.jobs, canDo);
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
          dots: pastDots,
          refresh,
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
      setReport(payload);
      onReport?.(payload);
      const employment = payload.national?.bySoc?.[socs[0] ?? ""]?.employment;
      setStatus(employment
        ? `OEWS national employment is ${employment.source.origin}${payload.cached ? ", from cache" : ""}. O*NET is ${payload.onet?.source.origin ?? "not available"}.`
        : "Government sources returned. Some figures are not available.");
    } catch {
      setStatus("Live sources could not be completed. Workbook national DOT counts are unchanged.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void resolveAndLookup(false);
    // Reload when the case location or past-work codes change. Refresh is manual.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lookupKey]);

  const primary = pastDots[0] ? primarySoc(pastDots[0])?.soc : undefined;
  const primaryEmployment = primary ? report?.national?.bySoc[primary]?.employment : undefined;

  return (
    <section id="local-labor-summary" className="saas-card space-y-3">
      <h3 className="text-lg font-semibold">Local labor market</h3>
      <p className="text-sm text-ink/65">
        The Dictionary of Occupational Titles (1991) is static. National DOT counts in the filter are the 2024 workbook. BLS OEWS, the Occupational Requirements Survey, and employment projections are requested live and labeled with source, period, and retrieval time. A blank cell is not available. Nothing here is estimated.
      </p>
      <div className="no-print grid sm:grid-cols-3 lg:grid-cols-6 gap-2">
        <Field label="Street" value={place.street} onChange={(street) => onLocation({ ...place, street })} />
        <Field label="ZIP" value={place.zip} onChange={(zip) => onLocation({ ...place, zip })} />
        <Field label="City" value={place.city} onChange={(city) => onLocation({ ...place, city })} />
        <Field label="County" value={place.county} onChange={(county) => onLocation({ ...place, county })} />
        <Field label="State" value={place.state} onChange={(state) => onLocation({ ...place, state: state.toUpperCase().slice(0, 2), stateFips: STATE_FIPS[state.toUpperCase()] ?? place.stateFips })} />
        <Field label="CBSA" value={place.cbsa} onChange={(cbsa) => onLocation({ ...place, cbsa })} />
        <Field label="Area name" value={place.areaName} onChange={(areaName) => onLocation({ ...place, areaName })} />
      </div>
      <div className="no-print flex flex-wrap gap-2">
        <button type="button" className="grad-tealblue text-white font-semibold px-4 py-2 rounded-md text-sm" onClick={() => resolveAndLookup(true)} disabled={busy}>
          {busy ? "Refreshing…" : "Refresh data"}
        </button>
        <button type="button" className="px-4 py-2 rounded-md text-sm border border-ink/15" onClick={() => window.print()}>
          Print / Save as PDF
        </button>
      </div>
      {status ? <p className="text-sm" data-source-status="summary">{status}</p> : null}
      {primaryEmployment ? (
        <p className="text-sm" data-source-status="oews">
          OEWS {primary} national employment: {primaryEmployment.value == null ? "not available" : primaryEmployment.value.toLocaleString("en-US")} · {primaryEmployment.source.origin} · {primaryEmployment.source.referencePeriod ?? "period not returned"} · retrieved {formatRetrieved(primaryEmployment.source.retrievedAt)}
          {" "}<a className="underline" href={primaryEmployment.source.url}>BLS series</a>
        </p>
      ) : null}
      {report ? <SourcePanels report={report} primary={primary} /> : null}
      <div className="no-print flex flex-wrap gap-2 items-center text-sm">
        <span className="text-ink/60">View</span>
        {(["all", "national", "state", "metropolitan"] as GeoView[]).map((id) => (
          <button key={id} type="button" className={`px-3 py-1 rounded-md border ${view === id ? "bg-ink text-white border-ink" : "border-ink/15"}`} onClick={() => setView(id)}>
            {id === "all" ? "National, state, and metro" : id === "national" ? "National" : id === "state" ? "State" : "Local metro"}
          </button>
        ))}
      </div>
      {results.map((result) => (
        <article key={result.id} className="space-y-3 text-sm border-t border-ink/10 pt-3">
          <h4 className="font-semibold">{result.label}: national economy</h4>
          <p>
            {result.otherCount.toLocaleString("en-US")} occupations and {result.nationalTotal.toLocaleString("en-US")} jobs inside this hypothetical.
            Workbook national DOT counts, 2024, static.{" "}
            <a className="underline" href={report?.workbook.url ?? "https://www.dol.gov/agencies/oalj/topics/libraries/LIBDOT"}>Dictionary of Occupational Titles</a>.
            State and metro OEWS figures are not added to this total.
          </p>
          <Group title="1. Past relevant work" jobs={result.pastWork.map((work) => ({ dot: work.dot, title: work.title, national: work.national }))} report={report} view={view} sortBy={sortBy} />
          <Group title="2. Work the client can do under this hypothetical" jobs={result.otherWork.filter((job) => job.withinHypothetical)} report={report} view={view} sortBy={sortBy} />
          <div>
            <h4 className="font-semibold">3. Transferable-skills occupations</h4>
            <p className="text-ink/70">{transfer.note}</p>
            <Group title="" jobs={transfer.jobs} report={report} view={view} sortBy={sortBy} />
          </div>
        </article>
      ))}
      <References report={report} />
    </section>
  );
}

function SourcePanels({ report, primary }: { report: LiveReport; primary?: string }) {
  const projection = primary ? report.projections[primary.replace(/(\d{2})-(\d{4}).*/, "$1-$2").slice(0, 7)] ?? report.projections[primary.slice(0, 7)] : undefined;
  const projectionEntry = projection ?? Object.values(report.projections)[0];
  return (
    <div className="space-y-3 text-sm">
      {report.notes.map((note) => <p key={note}>{note}</p>)}
      {report.onet ? (
        <div>
          <h4 className="font-semibold">O*NET {report.onet.title ?? report.onet.soc}</h4>
          <p>
            {report.onet.release ?? "Release not stated by the service"}. {originLabel(report.onet.source)}. Retrieved {formatRetrieved(report.onet.source.retrievedAt)}.{" "}
            <a className="underline" href={report.onet.source.url}>O*NET OnLine</a>
          </p>
          {report.onet.description ? <p>{report.onet.description}</p> : null}
          {report.onet.tasks.length ? <ul className="list-disc pl-5">{report.onet.tasks.map((task) => <li key={task}>{task}</li>)}</ul> : null}
          {report.onet.skills.length ? (
            <p>Skills: {report.onet.skills.map((skill) => skill.importance == null ? skill.name : `${skill.name} (${skill.importance})`).join("; ")}</p>
          ) : null}
        </div>
      ) : null}
      {report.ors.length ? (
        <div>
          <h4 className="font-semibold">Occupational Requirements Survey</h4>
          <ul>
            {report.ors.map((entry) => (
              <li key={entry.item.id}>
                {entry.item.group}: {entry.item.label} — {entry.cited.value == null ? "not available" : `${entry.cited.value}%`}{" "}
                <a className="underline" href={entry.cited.source.url}>{entry.cited.source.referencePeriod ?? "series"}</a>
                {" "}({originLabel(entry.cited.source)}, retrieved {formatRetrieved(entry.cited.source.retrievedAt)})
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {projectionEntry ? (
        <p>
          Employment projections {projectionEntry.base.source.referencePeriod ?? ""}: base {count(projectionEntry.base.value)}, projected {count(projectionEntry.projected.value)}, change {projectionEntry.percentChange.value == null ? "not available" : `${projectionEntry.percentChange.value}%`}, annual openings {count(projectionEntry.openings.value)}.{" "}
          <a className="underline" href={projectionEntry.base.source.url}>BLS Employment Projections</a>. {originLabel(projectionEntry.base.source)}. Retrieved {formatRetrieved(projectionEntry.base.source.retrievedAt)}.
        </p>
      ) : null}
    </div>
  );
}

function References({ report }: { report: LiveReport | null }) {
  const references = report?.references ?? [];
  if (!references.length) return null;
  return (
    <section id="hypo-references" className="space-y-2 text-sm border-t border-ink/10 pt-3">
      <h3 className="text-lg font-semibold">References</h3>
      <ol className="list-decimal pl-5 space-y-1">
        {references.map((source) => (
          <li key={source.id}>{formatReference(source)}</li>
        ))}
      </ol>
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
    if (socs.length === 8) break;
  }
  return socs;
}

function Group({
  title,
  jobs,
  report,
  view,
  sortBy,
}: {
  title: string;
  jobs: ListedJob[];
  report: LiveReport | null;
  view: GeoView;
  sortBy: "national" | "title";
}) {
  if (!title && jobs.length === 0) return null;
  const ordered = [...jobs].sort((a, b) =>
    sortBy === "title" ? a.title.localeCompare(b.title) : (b.national ?? -1) - (a.national ?? -1),
  );
  const areas = (
    [
      ["national", "National OEWS", report?.national ?? null],
      ["state", "State OEWS", report?.state ?? null],
      ["metropolitan", "Local OEWS", report?.metropolitan ?? null],
    ] as const
  ).filter(([id]) => view === "all" || view === id);
  return (
    <div>
      {title ? <h4 className="font-semibold">{title}</h4> : null}
      {ordered.length === 0 ? <p className="text-ink/55">None.</p> : (
        <div className="overflow-x-auto max-h-80 mt-1 print:max-h-none print:overflow-visible">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-ink/15">
                <th className="py-1 pr-3">Occupation</th>
                <th className="py-1 pr-3">National DOT jobs, 2024 workbook, static</th>
                {areas.map(([id, label]) => <th key={id} className="py-1 pr-3">{label}</th>)}
              </tr>
            </thead>
            <tbody>
              {ordered.slice(0, 40).map((job) => {
                const links = job.dot ? socsForDot(job.dot) : [];
                const soc = links[0];
                return (
                  <tr key={`${title}-${job.dot}-${job.title}`} className="border-b border-ink/5 align-top">
                    <td className="py-1 pr-3">
                      {job.title}{job.dot ? ` · DOT ${job.dot}` : ""}
                      {soc ? <div className="text-ink/55">SOC {soc.soc}. OEWS is broader than this DOT.{links.length > 1 ? ` Also ${links.slice(1).map((item) => item.soc).join(", ")}.` : ""}</div> : <div className="text-ink/55">No public O*NET-SOC crosswalk.</div>}
                    </td>
                    <td className="py-1 pr-3">
                      {job.national == null ? "not available" : job.national.toLocaleString("en-US")}
                      <div className="text-ink/55">1991 DOT, static. <a className="underline" href={report?.dot.url ?? "https://www.dol.gov/agencies/oalj/topics/libraries/LIBDOT"}>DOL DOT library</a></div>
                    </td>
                    {areas.map(([id, label, area]) => (
                      <td key={id} className="py-1 pr-3"><AreaCell label={label} area={area} soc={soc?.soc ?? ""} /></td>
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

function AreaCell({ label, area, soc }: { label: string; area: LiveReport["national"]; soc: string }) {
  if (!area) return <span>{label}: not resolved.</span>;
  if (!soc) return <span>not available</span>;
  const slice = area.bySoc[soc];
  if (!slice) return <span>{area.areaName}: not available</span>;
  return (
    <span>
      {area.areaName}. Employment <CitedFigure cited={slice.employment} kind="count" />. Median annual wage <CitedFigure cited={slice.median} kind="money" />.
    </span>
  );
}

function CitedFigure({ cited, kind }: { cited?: Cited<number>; kind: "count" | "money" }) {
  if (!cited || cited.value == null) return <span>not available</span>;
  return (
    <a className="underline" href={cited.source.url}>
      {kind === "money" ? money(cited.value) : count(cited.value)}
    </a>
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
