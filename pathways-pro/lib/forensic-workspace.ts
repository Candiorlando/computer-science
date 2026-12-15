// Litigation forensic services. Standards, business-day due dates, and the
// Rule 26 draft. A new standard is one entry in FORENSIC_SERVICES.

import { primarySoc, STATE_FIPS } from "./labor-market";
import { formatReferences, makeSource, staticFilterSources, type SourceRecord } from "./live-data/source";

export type Authority = {
  citation: string;
  url?: string;
};

export type StandardItem = {
  id: string;
  text: string;
  authority: Authority;
};

export type ForensicServiceId =
  | "forensic-vocational-evaluation"
  | "earning-capacity-assessment"
  | "labor-market-analysis"
  | "expert-testimony-deposition"
  | "forensic-file-review-rebuttal"
  | "transferable-skills-analysis";

const FRCP: Authority = {
  citation: "Fed. R. Civ. P. 26(a)(2)(B)",
  url: "https://www.law.cornell.edu/rules/frcp/rule_26",
};
const FRE702: Authority = {
  citation: "Fed. R. Evid. 702",
  url: "https://www.law.cornell.edu/rules/fre/rule_702",
};
const FRE703: Authority = {
  citation: "Fed. R. Evid. 703",
  url: "https://www.law.cornell.edu/rules/fre/rule_703",
};
const FRE705: Authority = {
  citation: "Fed. R. Evid. 705",
  url: "https://www.law.cornell.edu/rules/fre/rule_705",
};
const DAUBERT: Authority = {
  citation: "Daubert v. Merrell Dow Pharmaceuticals, Inc., 509 U.S. 579 (1993)",
  url: "https://www.law.cornell.edu/supremecourt/text/509/579",
};
const KUMHO: Authority = {
  citation: "Kumho Tire Co. v. Carmichael, 526 U.S. 137 (1999)",
  url: "https://www.law.cornell.edu/supremecourt/text/526/137",
};
const JOINER: Authority = {
  citation: "General Electric Co. v. Joiner, 522 U.S. 136 (1997)",
  url: "https://www.law.cornell.edu/supremecourt/text/522/136",
};
const FRYE: Authority = {
  citation: "Frye v. United States, 293 F. 1013 (D.C. Cir. 1923)",
};
const ILLINOIS: Authority = {
  citation: "Ill. R. Evid. 702 (Illinois follows Frye)",
  url: "https://www.illinoiscourts.gov/courts/supreme-court/courts-supreme-court-illinois-rules-of-evidence/",
};
const SSR8241: Authority = {
  citation: "SSR 82-41",
  url: "https://www.ssa.gov/OP_Home/rulings/di/02/SSR82-41-di-02.html",
};
const ABVE: Authority = {
  citation: "ABVE Code of Ethics",
  url: "https://abve.net/code-of-ethics",
};
const OEWS: Authority = { citation: "BLS Occupational Employment and Wage Statistics", url: "https://www.bls.gov/oes/" };
const QCEW: Authority = { citation: "BLS Quarterly Census of Employment and Wages", url: "https://www.bls.gov/cew/" };
const ORS: Authority = { citation: "BLS Occupational Requirements Survey", url: "https://www.bls.gov/ors/" };
const DOT: Authority = {
  citation: "Dictionary of Occupational Titles (1991)",
  url: "https://www.dol.gov/agencies/oalj/PUBLIC/DOT/REFERENCES/DOTPARTS",
};
const SCO: Authority = {
  citation: "Selected Characteristics of Occupations (1993). Official standalone URL not verified.",
};
const WORKLIFE: Authority = {
  citation: "Skoog, Ciecka, and Krueger worklife tables. Official public table URL not verified.",
};

export const JURISDICTIONS = [
  { id: "daubert", label: "Daubert (federal and most states)" },
  { id: "frye", label: "Frye jurisdiction" },
  { id: "illinois", label: "Illinois — Frye, Ill. R. Evid. 702" },
] as const;

export type JurisdictionId = (typeof JURISDICTIONS)[number]["id"];

function item(id: string, text: string, authority: Authority): StandardItem {
  return { id, text, authority };
}

export const FORENSIC_STANDARDS: Record<ForensicServiceId, StandardItem[]> = {
  "forensic-vocational-evaluation": [
    item("fve-26", "Signed written report with opinions, basis, facts, exhibits, qualifications, four-year testimony list, and compensation.", FRCP),
    item("fve-702", "Expert qualified by knowledge, skill, experience, training, or education; reliable methods reliably applied.", FRE702),
    item("fve-daubert", "Methodology tested, peer-reviewed, with a known error rate, and generally accepted.", DAUBERT),
    item("fve-kumho", "The Daubert gatekeeping duty applies to this vocational opinion.", KUMHO),
    item("fve-frye", "In a Frye jurisdiction, state the general-acceptance standard. Illinois uses Frye under Ill. R. Evid. 702.", ILLINOIS),
    item("fve-records", "Medical records, FCE results, school records, and earnings records itemized with source notes.", DOT),
    item("fve-dotsco", "DOT and SCO demands documented. O*NET may be used as a litigation crosswalk, not for an SSA disability determination.", DOT),
    item("fve-norms", "WAIS-IV and WRAT-5 scores, if used, cite the norm table. Do not copy test items or norms into the file.", SCO),
    item("fve-abve", "Opinion is within expertise and is not a contingency-fee arrangement.", ABVE),
  ],
  "earning-capacity-assessment": [
    item("ec-capacity", "Opinion addresses what the evaluee can earn, not only past wages.", FRE702),
    item("ec-model", "Name the capacity model and document each element.", DAUBERT),
    item("ec-rfc", "Residual capacity stays within the medical or FCE restrictions of record.", FRE703),
    item("ec-oews", "Use geography-specific BLS OEWS wages and cite state labor-market information where used.", OEWS),
    item("ec-worklife", "State the worklife assumption from the Skoog-Ciecka-Krueger tables.", WORKLIFE),
    item("ec-mitigation", "Address reasonable diligence of the job search where earnings are below capacity.", FRE702),
    item("ec-pv", "Hand present value to the economist, or disclose the method and the discount-rate source.", FRCP),
  ],
  "labor-market-analysis": [
    item("lms-contacts", "Employer contacts recorded with date, name, title, openings, and wage quoted.", DAUBERT),
    item("lms-stats", "Statistical base is BLS QCEW and OEWS, with ORS used to check physical demands.", QCEW),
    item("lms-radius", "Commuting radius is tied to documented transportation and the pre-injury commute.", ORS),
    item("lms-dates", "Openings density has a stated date range.", OEWS),
    item("lms-repro", "A second expert could reconstruct every finding from the notes.", DAUBERT),
  ],
  "expert-testimony-deposition": [
    item("td-basis", "Opinions rest on facts of record or facts experts reasonably rely on, and the basis is disclosable.", FRE705),
    item("td-ceiling", "No new opinion at deposition beyond the Rule 26 report.", FRCP),
    item("td-list", "Testimony list for the prior four years and the compensation statement are current.", FRCP),
    item("td-terms", "DOT, SCO, OEWS, ORS, and the capacity model can be defined in plain language. O*NET is a litigation crosswalk only.", DOT),
    item("td-abve", "The opinion serves the trier of fact, not the retaining party.", ABVE),
  ],
  "forensic-file-review-rebuttal": [
    item("rb-verbatim", "Opposing opinions are inventoried verbatim with page cites.", FRE703),
    item("rb-daubert", "Audit whether the method was tested, peer-reviewed, error-rate-known, generally accepted, and reliably applied.", DAUBERT),
    item("rb-data", "Cited wages, openings, and transferability runs were re-pulled.", OEWS),
    item("rb-joiner", "Unsupported leaps are flagged. An ipse dixit opinion is not enough.", JOINER),
    item("rb-own", "The rebuttal has its own Rule 26 basis. A critique alone is not an opinion.", FRCP),
  ],
  "transferable-skills-analysis": [
    item("tsa-method", "Worker-trait method or named software, with inputs and settings disclosed.", DOT),
    item("tsa-records", "Work history checked against earnings records and job descriptions, not self-report alone.", SCO),
    item("tsa-codes", "Each transfer is tied to DOT work fields or MPSMS codes.", DOT),
    item("tsa-ssr", "Where the matter intersects Social Security, apply SSR 82-41: skills transfer, not traits.", SSR8241),
    item("tsa-sign", "Signed by a CRC or CVE, with ABVE certification noted where held.", ABVE),
  ],
};

export const DEPOSITION_CHECKLIST: StandardItem[] = [
  item("dep-26", "Rule 26 report is finalized, signed, and disclosed on time. Opinions in the report are the ceiling at deposition.", FRCP),
  item("dep-list", "Testimony list for the last four years and the fee schedule are current and produced.", FRCP),
  item("dep-trace", "Every opinion traces to a record, a dataset, or a named method.", FRE702),
  item("dep-consistent", "The method matches what this expert has published or testified to before.", DAUBERT),
  item("dep-file", "Records log, labor-market notes, instrument protocols, and raw scores are available for inspection.", FRE703),
  item("dep-terms", "Prepared to define DOT, SCO, OEWS, ORS, and the capacity model. O*NET is not used for an SSA determination.", DOT),
  item("dep-scope", "No opinion on medical causation or psychiatric diagnosis.", FRE702),
];

export const CAPACITY_MODELS = ["RAPEL", "PEEDS-RAPEL", "Shahnasarian", "VRAM"] as const;

export const CAPACITY_ELEMENTS: Record<(typeof CAPACITY_MODELS)[number], string[]> = {
  RAPEL: ["Rehabilitation plan", "Access to the labor market", "Placeability", "Earnings capacity", "Labor-force participation"],
  "PEEDS-RAPEL": ["Pre-injury access", "Earnings", "Education", "Disability", "Skills", "RAPEL elements"],
  Shahnasarian: ["Pre-injury capacity", "Injury impact", "Rehabilitation", "Residual capacity", "Earnings"],
  VRAM: ["Vocational profile", "Residual capacity", "Access", "Method of earnings"],
};

/** Business days in the stated turnaround. Testimony is scheduled, so it has none. The due date uses the end of a range. */
export const FORENSIC_BUSINESS_DAYS: Record<ForensicServiceId, number | null> = {
  "forensic-vocational-evaluation": 21,
  "earning-capacity-assessment": 14,
  "labor-market-analysis": 10,
  "expert-testimony-deposition": null,
  "forensic-file-review-rebuttal": 14,
  "transferable-skills-analysis": 7,
};

export function isForensicServiceId(id: string): id is ForensicServiceId {
  return id in FORENSIC_STANDARDS;
}

export function addBusinessDays(start: Date, days: number): string {
  const date = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  let added = 0;
  while (added < days) {
    date.setUTCDate(date.getUTCDate() + 1);
    const weekday = date.getUTCDay();
    if (weekday !== 0 && weekday !== 6) added += 1;
  }
  return date.toISOString().slice(0, 10);
}

export type CheckState = { done: boolean; notes: string; evidence: string };
export type RecordRow = { id: string; type: string; date: string; source: string; page: string; notes: string };
export type ContactRow = {
  id: string;
  date: string;
  employer: string;
  contact: string;
  title: string;
  openings: string;
  wage: string;
  url: string;
  radius: string;
  range: string;
};
export type OpposingRow = { id: string; quote: string; page: string; daubert: string; dataCheck: string; joiner: boolean };

export type ForensicWorkspace = {
  jurisdiction: JurisdictionId;
  checks: Record<string, CheckState>;
  deposition: Record<string, CheckState>;
  records: RecordRow[];
  workHistory: string;
  earnings: string;
  rfc: string;
  capacityModel: (typeof CAPACITY_MODELS)[number] | "";
  capacityElements: Record<string, string>;
  worklife: string;
  mitigation: string;
  presentValue: string;
  discountSource: string;
  contacts: ContactRow[];
  opposing: OpposingRow[];
  tsaDots: string;
  tsaFields: string;
  tsaMpsms: string;
  tsaSvp: string;
  tsaSettings: string;
  tsaSsr: boolean;
  testimonyLog: string;
  compensation: string;
  draft: string;
  signed: boolean;
  signature: string;
};

export function emptyWorkspace(): ForensicWorkspace {
  return {
    jurisdiction: "daubert",
    checks: {},
    deposition: {},
    records: [],
    workHistory: "",
    earnings: "",
    rfc: "",
    capacityModel: "",
    capacityElements: {},
    worklife: "",
    mitigation: "",
    presentValue: "",
    discountSource: "",
    contacts: [],
    opposing: [],
    tsaDots: "",
    tsaFields: "",
    tsaMpsms: "",
    tsaSvp: "",
    tsaSettings: "",
    tsaSsr: false,
    testimonyLog: "",
    compensation: "",
    draft: "",
    signed: false,
    signature: "",
  };
}

export function incompleteStandards(serviceId: ForensicServiceId, workspace: ForensicWorkspace): StandardItem[] {
  return FORENSIC_STANDARDS[serviceId].filter((standard) => !workspace.checks[standard.id]?.done);
}

export function workspaceReferences(extra: SourceRecord[] = []): SourceRecord[] {
  const base = staticFilterSources();
  const seen = new Set(base.map((source) => source.group));
  return [...base, ...extra.filter((source) => !seen.has(source.group))];
}

export function buildRule26Draft(input: {
  serviceId: ForensicServiceId;
  serviceTitle: string;
  caseId: string;
  clientName: string;
  workspace: ForensicWorkspace;
  extraReferences?: SourceRecord[];
}): { text: string; incomplete: StandardItem[] } {
  const incomplete = incompleteStandards(input.serviceId, input.workspace);
  const authorities = [...FORENSIC_STANDARDS[input.serviceId], ...DEPOSITION_CHECKLIST]
    .filter((standard) => standard.authority.url)
    .map((standard) => makeSource({
      agency: "Cited authority",
      dataset: standard.authority.citation,
      detail: standard.text,
      referencePeriod: null,
      url: standard.authority.url ?? "",
      retrievedAt: null,
      origin: "static",
      cached: false,
      group: standard.authority.url,
    }));
  const references = formatReferences(workspaceReferences([...(input.extraReferences ?? []), ...authorities]));
  const lines = [
    `Draft expert report — ${input.serviceTitle}`,
    `Case ${input.caseId}. ${input.clientName}.`,
    `Jurisdiction: ${input.workspace.jurisdiction}. ${fryeNote(input.workspace.jurisdiction)} This draft is not signed.`,
    incomplete.length ? `Warning: ${incomplete.length} required standard item${incomplete.length === 1 ? "" : "s"} still incomplete.` : "Required standard items are checked.",
    "",
    "Opinions, basis, and facts considered",
    input.workspace.rfc || "Residual restrictions not entered.",
    input.workspace.workHistory || "Work history not entered.",
    input.workspace.earnings || "Earnings records not entered.",
    input.workspace.capacityModel ? `Capacity model: ${input.workspace.capacityModel}.` : "Capacity model not selected.",
    input.workspace.worklife ? `Worklife assumption: ${input.workspace.worklife}.` : "",
    input.workspace.mitigation ? `Mitigation: ${input.workspace.mitigation}.` : "",
    input.workspace.presentValue ? `Present value: ${input.workspace.presentValue}. Discount source: ${input.workspace.discountSource || "not stated"}.` : "",
    input.workspace.testimonyLog ? `Testimony, prior four years: ${input.workspace.testimonyLog}` : "",
    input.workspace.compensation ? `Compensation statement: ${input.workspace.compensation}` : "",
    "",
    "References",
    references,
    "",
    ONET_LITIGATION_NOTE,
  ];
  return { text: lines.filter(Boolean).join("\n"), incomplete };
}

export function fryeNote(jurisdiction: JurisdictionId): string {
  if (jurisdiction === "illinois") return "Illinois follows Frye under Ill. R. Evid. 702, not Daubert.";
  if (jurisdiction === "frye") return "This jurisdiction uses the Frye general-acceptance standard.";
  return "This jurisdiction uses Daubert and Kumho Tire gatekeeping.";
}

export const ONET_LITIGATION_NOTE = "O*NET is fine for a litigation crosswalk. It is not used for an SSA disability determination (EM-21065 REV 2).";

const DOT_CODE = /\d{3}\.\d{3}-\d{3}/g;
const SOC_CODE = /\d{2}-\d{4}(?:\.\d{2})?/g;

export function wageRequestForCase(input: {
  state?: string;
  zip?: string;
  city?: string;
  street?: string;
  county?: string;
  texts: string[];
}):
  | { ok: true; socs: string[]; dots: string[]; body: { street: string; zip: string; city: string; state: string; stateFips: string; cbsa: string; areaName: string; socs: string[]; dots: string[]; refresh: true } }
  | { ok: false; message: string } {
  const state = (input.state ?? "").trim().toUpperCase();
  const zip = (input.zip ?? "").trim();
  const stateFips = STATE_FIPS[state];
  if (!stateFips || !zip) {
    return { ok: false, message: "This case has no state and ZIP, so OEWS was not requested." };
  }
  const blob = input.texts.join("\n");
  const dots = [...new Set(blob.match(DOT_CODE) ?? [])];
  const written = blob.match(SOC_CODE) ?? [];
  const fromDots = dots.map((dot) => primarySoc(dot)?.soc).filter((soc): soc is string => Boolean(soc));
  const socs = [...new Set([...fromDots, ...written])].slice(0, 12);
  if (!socs.length) {
    return { ok: false, message: "Enter this case's DOT codes or SOC codes before requesting OEWS. No occupation was assumed." };
  }
  const place = [input.city?.trim(), state].filter(Boolean).join(", ");
  return {
    ok: true,
    socs,
    dots,
    body: {
      street: input.street?.trim() ?? "",
      zip,
      city: input.city?.trim() ?? "",
      state,
      stateFips,
      cbsa: "",
      areaName: input.county?.trim() ? `${input.county.trim()} County, ${place}` : place,
      socs,
      dots,
      refresh: true,
    },
  };
}

type WagePoint = { value?: number | null; source?: { origin?: string; referencePeriod?: string | null } };

export function summarizeWagePull(
  payload: {
    national?: { bySoc?: Record<string, { employment?: WagePoint; median?: WagePoint }> } | null;
    state?: { bySoc?: Record<string, { employment?: WagePoint; median?: WagePoint }> } | null;
    metropolitan?: { bySoc?: Record<string, { employment?: WagePoint; median?: WagePoint }> } | null;
  },
  socs: string[],
): string {
  const lines = socs.map((soc) => {
    const parts = (["national", "state", "metropolitan"] as const).map((area) => {
      const slice = payload[area]?.bySoc?.[soc];
      if (!slice) return "";
      const bits: string[] = [];
      if (slice.median?.value != null) bits.push(`median annual wage ${Number(slice.median.value).toLocaleString("en-US")}`);
      if (slice.employment?.value != null) bits.push(`employment ${Number(slice.employment.value).toLocaleString("en-US")}`);
      if (!bits.length) return `${area}: not published`;
      const source = slice.median?.source ?? slice.employment?.source;
      return `${area}: ${bits.join(", ")} (${source?.origin ?? "source not stated"}${source?.referencePeriod ? `, ${source.referencePeriod}` : ""})`;
    }).filter(Boolean);
    return parts.length ? `${soc} — ${parts.join("; ")}.` : `${soc} — no OEWS figures returned.`;
  });
  if (!payload.metropolitan) lines.push("No metropolitan area code is stored on this case, so a metro wage was not requested.");
  return lines.join(" ");
}
