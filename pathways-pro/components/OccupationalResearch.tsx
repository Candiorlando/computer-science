"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { caseAccess } from "@/lib/counselor-cases";
import { loadSession } from "@/lib/session";
import { findClientByCaseId } from "@/lib/users";
import { primarySoc, STATE_FIPS } from "@/lib/labor-market";
import {
  APPORTIONMENT,
  ONET_ATTRIBUTION,
  ORS_STRENGTH_NOTE,
  RESEARCH_NAME,
  loadSavedResearch,
  occupationDetail,
  researchExport,
  residualOccupations,
  saveResearch,
  searchOccupations,
  transferableOccupations,
  type CapacityProfile,
  type ResearchMode,
} from "@/lib/occupational-research";
import { loadProfileVersions } from "@/lib/claimant-profile";
import type { Exertion } from "@/lib/hypo-filter";

export function OccupationalResearch({ caseId }: { caseId: string }) {
  const client = findClientByCaseId(caseId);
  const [mode, setMode] = useState<ResearchMode>("litigation");
  const [text, setText] = useState("");
  const [dot, setDot] = useState("");
  const [soc, setSoc] = useState("");
  const [industry, setIndustry] = useState("");
  const [selected, setSelected] = useState("211.462-010");
  const [capacity, setCapacity] = useState<CapacityProfile>({ strength: "light", maxSvp: 2 });
  const [history, setHistory] = useState("211.462-010");
  const [tsaMode, setTsaMode] = useState<"ssr-82-41" | "litigation">("ssr-82-41");
  const [savedNote, setSavedNote] = useState("");
  const [gate, setGate] = useState<"pending" | "ok" | "denied" | "missing">("pending");
  const [profilePlace, setProfilePlace] = useState<{ zip?: string; city?: string; state?: string; county?: string; stateFips?: string; cbsa?: string; areaName?: string } | null>(null);
  useEffect(() => {
    const session = loadSession();
    if (!session || session.role !== "counselor") {
      setGate("denied");
      return;
    }
    setGate(caseAccess(session, caseId));
  }, [caseId]);
  useEffect(() => {
    if (gate !== "ok") return;
    const current = loadProfileVersions(caseId)[0];
    if (!current) return;
    const dots = current.profile.pastWork.map((work) => work.dot).filter(Boolean);
    if (dots.length) setHistory(dots.join(" "));
    const svps = current.profile.pastWork.map((work) => work.svp);
    setCapacity({ strength: current.rfc.exertion, maxSvp: svps.length ? Math.max(...svps) : 2 });
    setProfilePlace(current.profile.location);
    if (current.profile.caseType === "ssa-disability") setMode("ssa");
  }, [caseId, gate]);
  const matches = useMemo(() => searchOccupations({ text, dot, soc, industry }), [text, dot, soc]);
  const detail = occupationDetail(selected);
  const residual = useMemo(() => residualOccupations(capacity).slice(0, 30), [capacity]);
  const transfer = useMemo(() => transferableOccupations(history.split(/[\s,]+/).filter(Boolean), tsaMode), [history, tsaMode]);
  const socCode = detail ? primarySoc(detail.job.dot)?.soc ?? null : null;

  function currentExport(): string {
    const body = [
      detail ? `Occupation ${detail.job.title} DOT ${detail.job.dot}. Strength ${detail.job.strength}. SVP ${detail.job.svp}. Derived DOT-level jobs ${detail.job.national ?? "not available"}.` : "No occupation selected.",
      `Residual filter: ${capacity.strength}, SVP through ${capacity.maxSvp}, ${residual.length} shown.`,
      `TSA (${tsaMode}): ${transfer.note}`,
      industry ? `Industry query “${industry}” is not a field on the DOT extract. Use 2022 NAICS (https://www.census.gov/naics/) and OEWS industry tables (https://www.bls.gov/oes/).` : "",
    ].filter(Boolean).join("\n");
    return researchExport({ caseId, mode, body });
  }

  function persist() {
    const textOut = currentExport();
    saveResearch({ caseId, savedAt: new Date().toISOString(), text: textOut });
    setSavedNote("Saved on this case. The Rule 26 workspace can include the latest save.");
  }

  function download() {
    const blob = new Blob([currentExport()], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${caseId}-occupational-research.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (gate !== "ok") {
    return (
      <div className="space-y-2">
        <p className="text-xs uppercase tracking-widest text-ink/50">{RESEARCH_NAME}</p>
        <h1 className="text-2xl">{gate === "pending" ? "Checking case access…" : gate === "missing" ? "Case not found" : "Case not permitted"}</h1>
      </div>
    );
  }

  return (
    <div id="occupational-research" className="space-y-6">
      <header className="space-y-2">
        <p className="text-xs uppercase tracking-widest text-ink/50">{RESEARCH_NAME}</p>
        <h1 className="text-3xl font-semibold">{client?.name ?? "Case"} · {caseId}</h1>
        <p className="text-sm font-semibold">{mode === "ssa" ? "SSA mode" : "Litigation mode"}</p>
        <p className="text-sm text-ink/70 max-w-3xl">
          Public DOT and SCO fields from the bundled extract, the 2018 SOC bridge, and live BLS figures. {mode === "ssa" ? "O*NET exertion, aptitude, and temperament are hidden." : ONET_ATTRIBUTION}
        </p>
        <div className="no-print flex gap-2">
          <button type="button" className={`px-3 py-1 rounded-md border ${mode === "ssa" ? "bg-ink text-white" : ""}`} onClick={() => setMode("ssa")}>SSA mode</button>
          <button type="button" className={`px-3 py-1 rounded-md border ${mode === "litigation" ? "bg-ink text-white" : ""}`} onClick={() => setMode("litigation")}>Litigation mode</button>
          <Link className="px-3 py-1 rounded-md border" href={`/dashboard/forensic?case=${encodeURIComponent(caseId)}`}>Open Hypo Filter</Link>
          <button type="button" className="px-3 py-1 rounded-md border" onClick={persist}>Save on case</button>
          <button type="button" className="px-3 py-1 rounded-md border" onClick={download}>Export</button>
          <button type="button" className="px-3 py-1 rounded-md border" onClick={() => window.print()}>Print / Save as PDF</button>
        </div>
        {savedNote ? <p className="text-sm text-emerald-800">{savedNote}</p> : null}
      </header>

      <section className="saas-card space-y-3">
        <h2 className="text-xl font-semibold">Job browser</h2>
        <div className="no-print grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
          <input value={text} onChange={(event) => setText(event.target.value)} placeholder="Title or keyword" className="border border-ink/15 rounded-md px-2 py-1 text-sm" />
          <input value={dot} onChange={(event) => setDot(event.target.value)} placeholder="DOT code" className="border border-ink/15 rounded-md px-2 py-1 text-sm" />
          <input value={soc} onChange={(event) => setSoc(event.target.value)} placeholder="SOC 2018 or O*NET-SOC" className="border border-ink/15 rounded-md px-2 py-1 text-sm" />
          <input value={industry} onChange={(event) => setIndustry(event.target.value)} placeholder="NAICS or Census industry" className="border border-ink/15 rounded-md px-2 py-1 text-sm" />
        </div>
        {industry ? <p className="text-sm">Industry is classified under 2022 NAICS. This DOT extract has no industry code, so the list is not filtered by NAICS. <a className="underline" href="https://www.census.gov/naics/">Census NAICS</a></p> : null}
        <ul className="text-sm max-h-48 overflow-auto print:max-h-none">
          {matches.map((job) => (
            <li key={job.dot}>
              <button type="button" className="underline" onClick={() => setSelected(job.dot)}>{job.title} · DOT {job.dot}</button>
            </li>
          ))}
        </ul>
        {detail ? <OccupationCard dot={detail.job.dot} mode={mode} socCode={socCode} /> : <p>No bundled occupation matches.</p>}
        {socCode ? <LiveFigures soc={socCode} place={profilePlace ?? client?.location ?? null} /> : null}
      </section>

      <section className="saas-card space-y-3">
        <h2 className="text-xl font-semibold">Residual access</h2>
        <div className="no-print flex gap-2">
          <select value={capacity.strength} onChange={(event) => setCapacity({ ...capacity, strength: event.target.value as Exertion })} className="border border-ink/15 rounded-md px-2 py-1 text-sm">
            {(["sedentary", "light", "medium", "heavy", "very-heavy"] as Exertion[]).map((level) => <option key={level} value={level}>{level}</option>)}
          </select>
          <input type="number" min={1} max={9} value={capacity.maxSvp} onChange={(event) => setCapacity({ ...capacity, maxSvp: Number(event.target.value) })} className="border border-ink/15 rounded-md px-2 py-1 text-sm w-24" />
        </div>
        <p className="text-sm">{APPORTIONMENT} {ORS_STRENGTH_NOTE}</p>
        <ul className="text-sm">
          {residual.map((job) => <li key={job.dot}>{job.title} · DOT {job.dot} · {job.strength} · SVP {job.svp} · derived DOT-level {job.national ?? "not available"}</li>)}
        </ul>
      </section>

      <section className="saas-card space-y-3">
        <h2 className="text-xl font-semibold">Transferable occupations</h2>
        <div className="no-print flex gap-2">
          <button type="button" className={`px-3 py-1 rounded-md border ${tsaMode === "ssr-82-41" ? "bg-ink text-white" : ""}`} onClick={() => setTsaMode("ssr-82-41")}>SSR 82-41</button>
          <button type="button" className={`px-3 py-1 rounded-md border ${tsaMode === "litigation" ? "bg-ink text-white" : ""}`} onClick={() => setTsaMode("litigation")}>Litigation</button>
        </div>
        <input value={history} onChange={(event) => setHistory(event.target.value)} placeholder="Past DOT codes" className="no-print w-full border border-ink/15 rounded-md px-2 py-1 text-sm" />
        <p className="text-sm">{transfer.note}</p>
        <ul className="text-sm">
          {transfer.hits.map((hit) => <li key={hit.job.dot}>{hit.job.title} · DOT {hit.job.dot}. {hit.reason} Derived DOT-level {hit.job.national ?? "not available"}.</li>)}
        </ul>
      </section>
    </div>
  );
}

function citedCount(point: { value?: number | null; source?: { origin?: string; referencePeriod?: string | null } } | undefined): string {
  if (point?.value == null || !Number.isFinite(Number(point.value))) return "not available";
  const period = point.source?.referencePeriod ? `, ${point.source.referencePeriod}` : "";
  return `${Number(point.value).toLocaleString("en-US")} (${point.source?.origin ?? "source not stated"}${period})`;
}

function LiveFigures({ soc, place }: { soc: string; place: { zip?: string; city?: string; state?: string; county?: string; stateFips?: string; cbsa?: string; areaName?: string } | null }) {
  const [text, setText] = useState("Requesting live BLS figures…");
  const state = place?.state?.trim().toUpperCase() ?? "";
  const stateFips = place?.stateFips || STATE_FIPS[state] || "";
  useEffect(() => {
    let cancelled = false;
    if (!place?.zip || !stateFips) {
      setText("This case has no state and ZIP, so state and metro OEWS were not requested. National figures need a place on the case.");
      return;
    }
    (async () => {
      const response = await fetch("/api/labor-market", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          zip: place.zip,
          city: place.city ?? "",
          state,
          stateFips,
          cbsa: place.cbsa ?? "",
          areaName: place.areaName || [place.county, place.city, state].filter(Boolean).join(", "),
          socs: [soc],
          dots: [],
          refresh: false,
        }),
      });
      const payload = await response.json();
      if (cancelled) return;
      const national = payload.national?.bySoc?.[soc]?.employment;
      const stateRow = payload.state?.bySoc?.[soc]?.employment;
      const metro = payload.metropolitan?.bySoc?.[soc]?.employment;
      const wage = payload.national?.bySoc?.[soc]?.median;
      const outlook = payload.outlook?.[soc.slice(0, 7)];
      const stateLabel = payload.place?.stateName || state;
      const metroLabel = payload.place?.areaName || "Metro";
      setText([
        `National OEWS employment ${citedCount(national)}.`,
        `${stateLabel} OEWS employment ${citedCount(stateRow)}.`,
        metro ? `${metroLabel} OEWS employment ${citedCount(metro)}.` : `${metroLabel}: no metropolitan area code is stored, so a metro figure was not requested.`,
        `National median annual wage ${citedCount(wage)}.`,
        outlook?.base?.value != null ? `Outlook base ${Number(outlook.base.value).toLocaleString("en-US")} (${outlook.base.source?.referencePeriod}).` : "Outlook base not available.",
        ORS_STRENGTH_NOTE,
      ].join(" "));
    })();
    return () => { cancelled = true; };
  }, [soc, place?.zip, place?.city, place?.county, state, stateFips]);
  return <p className="text-sm">{text}</p>;
}

function OccupationCard({ dot, mode, socCode }: { dot: string; mode: ResearchMode; socCode: string | null }) {
  const detail = occupationDetail(dot);
  if (!detail) return null;
  const job = detail.job;
  return (
    <article className="space-y-2 text-sm border-t border-ink/10 pt-3">
      <h3 className="text-lg font-semibold">{job.title}</h3>
      <p>DOT {job.dot}. Static 1991 Dictionary of Occupational Titles. <a className="underline" href="https://www.dol.gov/agencies/oalj/PUBLIC/DOT/REFERENCES/DOTPARTS">Official DOL copy</a>. The full narrative is on that copy. This extract has the title, strength, SVP, and the physical-demand codes that were bundled.</p>
      <p>SCO 1993, static, fields in this extract: {detail.present.join(", ") || "none"}. Not in this extract: {detail.absent.join(", ")}.</p>
      <p>2018 SOC crosswalk: {detail.soc.map((link) => `${link.soc} ${link.title}`).join("; ") || "none"}.</p>
      <p>Derived DOT-level employment: {job.national == null ? "not available" : job.national.toLocaleString("en-US")}. {APPORTIONMENT}</p>
      <p>{ORS_STRENGTH_NOTE}</p>
      <p>Live OEWS, projections, and ORS for this SOC are on the Hypo Filter labor-market panel. {socCode ? <a className="underline" href={`https://data.bls.gov/timeseries/OEUN0000000000000${socCode.replace("-", "").slice(0, 6)}01`}>National OEWS employment series</a> : null} {socCode ? <a className="underline" href={socCode.startsWith("41-2011") ? "https://www.bls.gov/ooh/sales/cashiers.htm" : "https://www.bls.gov/ooh/"}>OOH</a> : null}</p>
      {mode === "litigation" && socCode ? (
        <p>{ONET_ATTRIBUTION} <a className="underline" href={`https://www.onetonline.org/link/summary/${socCode}`}>O*NET summary for {socCode}</a>. Tasks, skills, knowledge, and work context are on that page. They are not copied here.</p>
      ) : null}
    </article>
  );
}
