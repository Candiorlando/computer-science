"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { TestimonyScriptPanel } from "@/components/TestimonyScript";
import { loadProfileVersions } from "@/lib/claimant-profile";
import { caseAccess } from "@/lib/counselor-cases";
import { loadSession } from "@/lib/session";
import { findClientByCaseId, type CounselorUser } from "@/lib/users";
import { loadServiceRequests } from "@/lib/service-requests";
import { getService } from "@/lib/service-catalog";
import { formatReference, type SourceRecord } from "@/lib/live-data/source";
import { loadSavedResearch } from "@/lib/occupational-research";
import { blankFacts, type TestimonyFacts } from "@/lib/testimony-script";
import {
  buildRule26Draft,
  CAPACITY_ELEMENTS,
  CAPACITY_MODELS,
  DEPOSITION_CHECKLIST,
  emptyWorkspace,
  FORENSIC_STANDARDS,
  fryeNote,
  incompleteStandards,
  isForensicServiceId,
  JURISDICTIONS,
  ONET_LITIGATION_NOTE,
  summarizeWagePull,
  wageRequestForCase,
  type CheckState,
  type ContactRow,
  type ForensicServiceId,
  type ForensicWorkspace,
  type JurisdictionId,
  type OpposingRow,
  type RecordRow,
} from "@/lib/forensic-workspace";

const STORAGE_KEY = "pathways-pro:forensic-workspace-v1";
const FORENSIC_TOOLS = [
  ["loss-of-earning-capacity", "Loss of Earning Capacity Tool"],
  ["forensic-labor-market-review", "Forensic Labor Market Review"],
  ["functional-capacity-impact", "Functional Capacity Impact Tool"],
  ["transferable-skills-analysis-tsa", "Transferable Skills Analysis (TSA)"],
  ["functional-capacity-evaluation", "Functional Capacity Evaluation (FCE)"],
  ["earning-capacity-assessment", "Earning Capacity Assessment"],
  ["wide-range-achievement-test", "Wide Range Achievement Test (WRAT)"],
  ["labor-market-survey", "Labor Market Survey (LMS)"],
] as const;

function loadWorkspace(requestId: string): ForensicWorkspace {
  if (typeof window === "undefined") return emptyWorkspace();
  try {
    const all = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, ForensicWorkspace>;
    return { ...emptyWorkspace(), ...all[requestId] };
  } catch {
    return emptyWorkspace();
  }
}

function saveWorkspace(requestId: string, workspace: ForensicWorkspace) {
  const all = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, ForensicWorkspace>;
  all[requestId] = workspace;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
}

export default function ForensicWorkspacePage() {
  const router = useRouter();
  const params = useParams();
  const caseId = String(params.caseId);
  const requestId = String(params.requestId);
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<CounselorUser | null>(null);
  const [workspace, setWorkspace] = useState<ForensicWorkspace>(emptyWorkspace);
  const [wageStatus, setWageStatus] = useState("");
  const [wageReferences, setWageReferences] = useState<{ id: string; text: string }[]>([]);

  useEffect(() => {
    const session = loadSession();
    if (!session) {
      router.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    if (session.role !== "counselor") {
      router.replace("/portal");
      return;
    }
    setUser(session);
    setWorkspace(loadWorkspace(requestId));
    setReady(true);
  }, [requestId, router]);

  const request = useMemo(
    () => loadServiceRequests().find((item) => item.id === requestId) ?? null,
    [requestId, ready],
  );
  const client = findClientByCaseId(caseId);
  const serviceId = request?.serviceId ?? "";
  const standards = isForensicServiceId(serviceId) ? FORENSIC_STANDARDS[serviceId] : [];
  const open = isForensicServiceId(serviceId) ? incompleteStandards(serviceId, workspace) : [];

  function update(next: ForensicWorkspace) {
    setWorkspace(next);
    saveWorkspace(requestId, next);
  }

  function setCheck(id: string, patch: Partial<CheckState>) {
    const current = workspace.checks[id] ?? { done: false, notes: "", evidence: "" };
    update({ ...workspace, checks: { ...workspace.checks, [id]: { ...current, ...patch } } });
  }

  async function pullWages() {
    if (!client) return;
    const saved = savedCasePlace(caseId);
    const place = client.location?.state && client.location.zip ? client.location : saved;
    const requestBody = wageRequestForCase({
      state: place?.state,
      zip: place?.zip,
      city: place?.city,
      street: place?.street,
      county: place?.county,
      texts: [workspace.workHistory, workspace.tsaDots, workspace.earnings, ...(saved?.dots ?? [])],
    });
    if (!requestBody.ok) {
      setWageStatus(requestBody.message);
      return;
    }
    setWageStatus("Requesting BLS OEWS for the occupations and place on this case…");
    const response = await fetch("/api/labor-market", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestBody.body),
    });
    const payload = await response.json();
    if (!response.ok) {
      setWageStatus(payload.error || "OEWS request failed.");
      return;
    }
    setWageReferences(((payload.references ?? []) as SourceRecord[]).slice(0, 8).map((source) => ({
      id: source.id,
      text: formatReference(source),
    })));
    setWageStatus(summarizeWagePull(payload, requestBody.socs));
  }

  if (!ready || !user) return null;
  const access = caseAccess(user, caseId);
  if (!client || access === "missing") {
    return (
      <div className="space-y-3">
        <Link href="/caseload" className="text-sm text-emerald-700 hover:underline">← Caseload</Link>
        <h1 className="text-2xl">Case not found</h1>
      </div>
    );
  }
  if (access === "denied" || (request && request.subjectCaseId !== caseId)) {
    return (
      <div className="space-y-3">
        <Link href="/caseload" className="text-sm text-emerald-700 hover:underline">← Caseload</Link>
        <h1 className="text-2xl">Case not permitted</h1>
        <p className="text-sm text-ink/70">{caseId} is not open to this signed-in user.</p>
      </div>
    );
  }
  if (!request || !isForensicServiceId(serviceId)) {
    return (
      <div className="space-y-3">
        <Link href={`/case/${caseId}`} className="text-sm text-emerald-700 hover:underline">← Case</Link>
        <h1 className="text-2xl">This assignment is not one of the six litigation services.</h1>
      </div>
    );
  }

  const catalog = getService(serviceId);
  const draft = buildRule26Draft({
    serviceId,
    serviceTitle: request.serviceTitle,
    caseId,
    clientName: client?.name ?? request.subjectClientName ?? caseId,
    workspace,
    extraReferences: [],
  });

  return (
    <div id="forensic-workspace" className="space-y-6">
      <header className="space-y-1">
        <Link href={`/case/${caseId}`} className="text-xs text-emerald-700 hover:underline">← {client?.name ?? caseId}</Link>
        <h1 className="text-3xl font-semibold">{request.serviceTitle}</h1>
        <p className="text-sm text-ink/70">
          {catalog ? `${catalog.turnaround}. ${catalog.description}` : request.serviceTitle} Due {request.dueDate}.
        </p>
        <p className="text-sm">{ONET_LITIGATION_NOTE}</p>
      </header>

      <section className="saas-card space-y-3">
        <h2 className="text-xl font-semibold">Standards</h2>
        <label className="block text-sm">
          Jurisdiction
          <select
            value={workspace.jurisdiction}
            onChange={(event) => update({ ...workspace, jurisdiction: event.target.value as JurisdictionId })}
            className="mt-1 w-full border border-ink/15 rounded-md px-3 py-2"
          >
            {JURISDICTIONS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <p className="text-sm">{fryeNote(workspace.jurisdiction)}</p>
        {open.length ? <p className="text-sm text-amber-800">{open.length} required standard items are still incomplete.</p> : <p className="text-sm text-emerald-800">Required standard items are checked.</p>}
        <ul className="space-y-3">
          {standards.map((standard) => {
            const state = workspace.checks[standard.id] ?? { done: false, notes: "", evidence: "" };
            return (
              <li key={standard.id} className="border border-ink/10 rounded-md p-3 space-y-2">
                <label className="flex gap-2 text-sm">
                  <input type="checkbox" checked={state.done} onChange={(event) => setCheck(standard.id, { done: event.target.checked })} />
                  <span>{standard.text}</span>
                </label>
                <p className="text-xs text-ink/60">
                  {standard.authority.citation}
                  {standard.authority.url ? <> · <a className="underline" href={standard.authority.url}>Official source</a></> : null}
                </p>
                <input value={state.notes} onChange={(event) => setCheck(standard.id, { notes: event.target.value })} placeholder="Notes" className="w-full border border-ink/15 rounded-md px-2 py-1 text-sm" />
                <input value={state.evidence} onChange={(event) => setCheck(standard.id, { evidence: event.target.value })} placeholder="Evidence" className="w-full border border-ink/15 rounded-md px-2 py-1 text-sm" />
              </li>
            );
          })}
        </ul>
      </section>

      <section className="saas-card space-y-3">
        <h2 className="text-xl font-semibold">Records and capacity</h2>
        <button type="button" className="no-print text-sm underline" onClick={() => update({ ...workspace, records: [...workspace.records, { id: `r-${Date.now()}`, type: "", date: "", source: "", page: "", notes: "" }] })}>Add record</button>
        {workspace.records.map((row) => (
          <RecordEditor key={row.id} row={row} onChange={(next) => update({ ...workspace, records: workspace.records.map((item) => item.id === row.id ? next : item) })} />
        ))}
        <textarea value={workspace.workHistory} onChange={(event) => update({ ...workspace, workHistory: event.target.value })} placeholder="Work history verified against records" className="w-full border border-ink/15 rounded-md px-3 py-2 text-sm" rows={2} />
        <textarea value={workspace.earnings} onChange={(event) => update({ ...workspace, earnings: event.target.value })} placeholder="Earnings records" className="w-full border border-ink/15 rounded-md px-3 py-2 text-sm" rows={2} />
        <textarea value={workspace.rfc} onChange={(event) => update({ ...workspace, rfc: event.target.value })} placeholder="RFC or FCE restrictions from the record" className="w-full border border-ink/15 rounded-md px-3 py-2 text-sm" rows={2} />
        <label className="block text-sm">Capacity model
          <select value={workspace.capacityModel} onChange={(event) => update({ ...workspace, capacityModel: event.target.value as ForensicWorkspace["capacityModel"] })} className="mt-1 w-full border border-ink/15 rounded-md px-3 py-2">
            <option value="">Select</option>
            {CAPACITY_MODELS.map((model) => <option key={model} value={model}>{model}</option>)}
          </select>
        </label>
        {workspace.capacityModel ? CAPACITY_ELEMENTS[workspace.capacityModel].map((element) => (
          <input key={element} value={workspace.capacityElements[element] ?? ""} onChange={(event) => update({ ...workspace, capacityElements: { ...workspace.capacityElements, [element]: event.target.value } })} placeholder={element} className="w-full border border-ink/15 rounded-md px-3 py-2 text-sm" />
        )) : null}
        <button type="button" className="no-print border border-ink/20 rounded-md px-3 py-2 text-sm" onClick={pullWages}>Pull OEWS wages</button>
        {wageStatus ? <p className="text-sm">{wageStatus}</p> : null}
        {wageReferences.map((reference) => <p key={reference.id} className="text-xs">{reference.text}</p>)}
        <input value={workspace.worklife} onChange={(event) => update({ ...workspace, worklife: event.target.value })} placeholder="Worklife assumption (Skoog-Ciecka-Krueger)" className="w-full border border-ink/15 rounded-md px-3 py-2 text-sm" />
        <textarea value={workspace.mitigation} onChange={(event) => update({ ...workspace, mitigation: event.target.value })} placeholder="Mitigation" className="w-full border border-ink/15 rounded-md px-3 py-2 text-sm" rows={2} />
        <input value={workspace.presentValue} onChange={(event) => update({ ...workspace, presentValue: event.target.value })} placeholder="Present-value handoff or method" className="w-full border border-ink/15 rounded-md px-3 py-2 text-sm" />
        <input value={workspace.discountSource} onChange={(event) => update({ ...workspace, discountSource: event.target.value })} placeholder="Discount-rate source" className="w-full border border-ink/15 rounded-md px-3 py-2 text-sm" />
      </section>

      <section className="saas-card space-y-3">
        <h2 className="text-xl font-semibold">Labor-market contacts</h2>
        <button type="button" className="no-print text-sm underline" onClick={() => update({ ...workspace, contacts: [...workspace.contacts, blankContact()] })}>Add employer contact</button>
        {workspace.contacts.map((row) => (
          <ContactEditor key={row.id} row={row} onChange={(next) => update({ ...workspace, contacts: workspace.contacts.map((item) => item.id === row.id ? next : item) })} />
        ))}
      </section>

      <section className="saas-card space-y-3">
        <h2 className="text-xl font-semibold">Opposing report</h2>
        <button type="button" className="no-print text-sm underline" onClick={() => update({ ...workspace, opposing: [...workspace.opposing, blankOpposing()] })}>Add verbatim opinion</button>
        {workspace.opposing.map((row) => (
          <OpposingEditor key={row.id} row={row} onChange={(next) => update({ ...workspace, opposing: workspace.opposing.map((item) => item.id === row.id ? next : item) })} />
        ))}
      </section>

      <section className="saas-card space-y-3">
        <h2 className="text-xl font-semibold">Transferable skills</h2>
        <button
          type="button"
          className="no-print text-sm underline"
          onClick={() => {
            const current = loadProfileVersions(caseId)[0];
            if (!current) return;
            const dots = current.profile.pastWork.map((work) => work.dot).filter(Boolean).join(" ");
            const svp = current.profile.pastWork.map((work) => `SVP ${work.svp}`).join(", ");
            update({ ...workspace, tsaDots: dots, tsaSvp: svp, workHistory: current.profile.pastWork.map((work) => work.title).filter(Boolean).join("; ") });
          }}
        >
          Use saved claimant profile
        </button>
        <input value={workspace.tsaDots} onChange={(event) => update({ ...workspace, tsaDots: event.target.value })} placeholder="DOT codes" className="w-full border border-ink/15 rounded-md px-3 py-2 text-sm" />
        <input value={workspace.tsaFields} onChange={(event) => update({ ...workspace, tsaFields: event.target.value })} placeholder="Work fields" className="w-full border border-ink/15 rounded-md px-3 py-2 text-sm" />
        <input value={workspace.tsaMpsms} onChange={(event) => update({ ...workspace, tsaMpsms: event.target.value })} placeholder="MPSMS" className="w-full border border-ink/15 rounded-md px-3 py-2 text-sm" />
        <input value={workspace.tsaSvp} onChange={(event) => update({ ...workspace, tsaSvp: event.target.value })} placeholder="SVP" className="w-full border border-ink/15 rounded-md px-3 py-2 text-sm" />
        <textarea value={workspace.tsaSettings} onChange={(event) => update({ ...workspace, tsaSettings: event.target.value })} placeholder="Settings disclosed" className="w-full border border-ink/15 rounded-md px-3 py-2 text-sm" rows={2} />
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={workspace.tsaSsr} onChange={(event) => update({ ...workspace, tsaSsr: event.target.checked })} /> Apply SSR 82-41 where the matter intersects Social Security</label>
      </section>

      <section className="saas-card space-y-3">
        <h2 className="text-xl font-semibold">Testimony and compensation</h2>
        <textarea value={workspace.testimonyLog} onChange={(event) => update({ ...workspace, testimonyLog: event.target.value })} placeholder="Testimony in the prior four years" className="w-full border border-ink/15 rounded-md px-3 py-2 text-sm" rows={3} />
        <textarea value={workspace.compensation} onChange={(event) => update({ ...workspace, compensation: event.target.value })} placeholder="Compensation statement" className="w-full border border-ink/15 rounded-md px-3 py-2 text-sm" rows={2} />
      </section>

      <section className="saas-card space-y-2">
        <h2 className="text-xl font-semibold">Embedded instruments</h2>
        <p className="text-sm text-ink/70">Results stay on this case. WRAT-5 records scores and a norm citation only. The FCE screen records the evaluator&apos;s measured results.</p>
        <ul className="text-sm space-y-1">
          {FORENSIC_TOOLS.map(([id, title]) => (
            <li key={id}><Link className="underline text-emerald-800" href={`/case/${caseId}/assessment/${id}`}>{title}</Link></li>
          ))}
        </ul>
      </section>

      <section className="saas-card space-y-3">
        <h2 className="text-xl font-semibold">Deposition readiness</h2>
        <ul className="space-y-2">
          {DEPOSITION_CHECKLIST.map((item) => {
            const state = workspace.deposition[item.id] ?? { done: false, notes: "", evidence: "" };
            return (
              <li key={item.id} className="text-sm">
                <label className="flex gap-2">
                  <input type="checkbox" checked={state.done} onChange={(event) => update({ ...workspace, deposition: { ...workspace.deposition, [item.id]: { ...state, done: event.target.checked } } })} />
                  <span>{item.text} {item.authority.url ? <a className="underline" href={item.authority.url}>{item.authority.citation}</a> : item.authority.citation}</span>
                </label>
              </li>
            );
          })}
        </ul>
        <button type="button" className="no-print border border-ink/20 rounded-md px-3 py-2 text-sm" onClick={() => window.print()}>Print / Save as PDF</button>
      </section>

      <TestimonyScriptPanel caseId={caseId} requestId={requestId} kind={serviceId} facts={testimonyFacts(serviceId, caseId, client.name, user, workspace, draft.text, wageStatus, wageReferences, open.map((item) => item.text))} />
      <p className="text-sm"><Link className="underline text-emerald-800" href={`/case/${caseId}/testimony`}>SSA hearing testimony script</Link></p>

      <section className="saas-card space-y-3">
        <h2 className="text-xl font-semibold">Rule 26 report</h2>
        {open.length ? <p className="text-sm text-amber-800">Warning: {open.length} required standard items are incomplete. The report stays a draft until you sign.</p> : null}
        <button
          type="button"
          className="no-print text-sm underline"
          disabled={workspace.signed}
          onClick={() => {
            if (workspace.signed) return;
            const latest = loadSavedResearch(caseId)[0];
            if (!latest) return;
            update({ ...workspace, draft: `${workspace.draft || draft.text}\n\n${latest.text}` });
          }}
        >
          Include saved occupational research
        </button>
        <textarea
          readOnly={workspace.signed}
          value={workspace.draft || draft.text}
          onChange={(event) => {
            if (workspace.signed) return;
            update({ ...workspace, draft: event.target.value });
          }}
          rows={14}
          className="w-full border border-ink/15 rounded-md px-3 py-2 text-sm"
        />
        <p className="text-xs text-ink/60">{workspace.signed ? "The signed report is locked." : "Editable draft. Signing locks this text."}</p>
        {workspace.signed ? <p className="text-sm">Signed by {workspace.signature}.</p> : (
          <button
            type="button"
            className="no-print bg-emerald-800 text-white rounded-md px-3 py-2 text-sm"
            onClick={() => {
              const name = window.prompt("Type your name to sign this draft") ?? "";
              if (!name.trim()) return;
              update({ ...workspace, draft: workspace.draft || draft.text, signed: true, signature: name.trim() });
            }}
          >
            Sign draft
          </button>
        )}
        <button type="button" className="no-print border border-ink/20 rounded-md px-3 py-2 text-sm" onClick={() => window.print()}>Print / Save as PDF</button>
      </section>
    </div>
  );
}

function RecordEditor({ row, onChange }: { row: RecordRow; onChange: (row: RecordRow) => void }) {
  return (
    <div className="grid sm:grid-cols-5 gap-2">
      {(["type", "date", "source", "page", "notes"] as const).map((key) => (
        <input key={key} value={row[key]} onChange={(event) => onChange({ ...row, [key]: event.target.value })} placeholder={key} className="border border-ink/15 rounded-md px-2 py-1 text-sm" />
      ))}
    </div>
  );
}

function ContactEditor({ row, onChange }: { row: ContactRow; onChange: (row: ContactRow) => void }) {
  const fields = ["date", "employer", "contact", "title", "openings", "wage", "url", "radius", "range"] as const;
  return (
    <div className="grid sm:grid-cols-3 gap-2">
      {fields.map((key) => (
        <input key={key} value={row[key]} onChange={(event) => onChange({ ...row, [key]: event.target.value })} placeholder={key} className="border border-ink/15 rounded-md px-2 py-1 text-sm" />
      ))}
    </div>
  );
}

function OpposingEditor({ row, onChange }: { row: OpposingRow; onChange: (row: OpposingRow) => void }) {
  return (
    <div className="space-y-2 border border-ink/10 rounded-md p-2">
      <textarea value={row.quote} onChange={(event) => onChange({ ...row, quote: event.target.value })} placeholder="Verbatim quote" className="w-full border border-ink/15 rounded-md px-2 py-1 text-sm" rows={2} />
      <input value={row.page} onChange={(event) => onChange({ ...row, page: event.target.value })} placeholder="Page cite" className="w-full border border-ink/15 rounded-md px-2 py-1 text-sm" />
      <input value={row.daubert} onChange={(event) => onChange({ ...row, daubert: event.target.value })} placeholder="Daubert-factor audit" className="w-full border border-ink/15 rounded-md px-2 py-1 text-sm" />
      <input value={row.dataCheck} onChange={(event) => onChange({ ...row, dataCheck: event.target.value })} placeholder="Re-pulled data check" className="w-full border border-ink/15 rounded-md px-2 py-1 text-sm" />
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={row.joiner} onChange={(event) => onChange({ ...row, joiner: event.target.checked })} /> Flag ipse dixit under GE v. Joiner</label>
    </div>
  );
}

function savedCasePlace(caseId: string): { state?: string; zip?: string; city?: string; street?: string; county?: string; dots: string[] } | null {
  if (typeof window === "undefined") return null;
  try {
    const all = JSON.parse(window.localStorage.getItem("pathways-pro:hypo-filters-v1") || "{}") as Record<string, { profile?: { location?: { state?: string; zip?: string; city?: string; street?: string; county?: string }; pastWork?: { dot?: string }[] } }[]>;
    const profile = all[caseId]?.[0]?.profile;
    if (!profile?.location?.state || !profile.location.zip) return null;
    return {
      ...profile.location,
      dots: (profile.pastWork ?? []).map((work) => work.dot ?? "").filter(Boolean),
    };
  } catch {
    return null;
  }
}

function testimonyFacts(
  serviceId: ForensicServiceId,
  caseId: string,
  clientName: string,
  user: CounselorUser,
  workspace: ForensicWorkspace,
  reportText: string,
  wageStatus: string,
  wageReferences: { text: string }[],
  incomplete: string[],
): TestimonyFacts {
  const facts = blankFacts(serviceId, caseId);
  facts.clientName = clientName;
  facts.expertName = user.name;
  facts.credentials = user.credentials;
  facts.priorTestimony = workspace.testimonyLog;
  facts.compensation = workspace.compensation;
  facts.reportSigned = workspace.signed;
  facts.reportText = workspace.draft || reportText;
  facts.records = workspace.records.map((row) => [row.type, row.date, row.source, row.page, row.notes].filter(Boolean).join(", ")).filter(Boolean);
  facts.dataPulls = wageStatus ? [wageStatus] : [];
  facts.references = wageReferences.map((row) => row.text);
  facts.workHistory = workspace.workHistory;
  facts.earnings = workspace.earnings;
  facts.rfc = workspace.rfc;
  facts.capacityModel = workspace.capacityModel;
  facts.jurisdictionNote = fryeNote(workspace.jurisdiction);
  facts.incompleteStandards = incomplete;
  facts.opposing = workspace.opposing.map((row) => [row.quote, row.page, row.joiner ? "Joiner flag" : ""].filter(Boolean).join(" — ")).filter(Boolean);
  return facts;
}

function blankContact(): ContactRow {
  return { id: `c-${Date.now()}`, date: "", employer: "", contact: "", title: "", openings: "", wage: "", url: "", radius: "", range: "" };
}

function blankOpposing(): OpposingRow {
  return { id: `o-${Date.now()}`, quote: "", page: "", daubert: "", dataCheck: "", joiner: false };
}
