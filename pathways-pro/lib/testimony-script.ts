// Testimony prep drafts. Every fact comes from the case record passed in.
// Missing facts stay as [FILL IN]. The draft does not invent credentials,
// job numbers, dates, or opinions.

import { ONET_LITIGATION_NOTE, type ForensicServiceId } from "./forensic-workspace";

const ORS_NOTE = "ORS “light” means lifting up to 25 pounds. SSA light work is lifting no more than 20 pounds.";

export const TESTIMONY_WATERMARK = "DRAFT — attorney work product / expert prep; not for disclosure";

export const DISCOVERABILITY_NOTE =
  "A draft like this may be discoverable under Fed. R. Civ. P. 26(b)(4). https://www.law.cornell.edu/rules/frcp/rule_26";

export const SSR_24_3P =
  "The current ruling is SSR 24-3p, Titles II and XVI: Use of Occupational Information and Vocational Specialist and Vocational Expert Evidence in Disability Determinations and Decisions, effective January 6, 2025 (89 Fed. Reg. 97158, December 6, 2024). SSR 24-3p rescinded and replaced SSR 00-4p. SSA no longer requires the adjudicator to identify and resolve conflicts between vocational evidence and the DOT. https://www.ssa.gov/OP_Home/rulings/di/02/SSR2024-03-di-02.html The rescinded ruling remains at https://www.ssa.gov/OP_Home/rulings/di/02/SSR2000-04-di-02.html and is marked Rescinded.";

export type TestimonyKind = ForensicServiceId | "ssa-hearing";

export const TESTIMONY_TITLES: Record<TestimonyKind, string> = {
  "forensic-vocational-evaluation": "Forensic Vocational Evaluation",
  "earning-capacity-assessment": "Wage-Earning Capacity / Loss of Earning Capacity",
  "labor-market-analysis": "Labor Market Assessment",
  "forensic-file-review-rebuttal": "VE File Review & Rebuttal",
  "transferable-skills-analysis": "TSA (Litigation)",
  "expert-testimony-deposition": "Expert Testimony & Deposition Support",
  "ssa-hearing": "SSA hearing VE testimony",
};

const KINDS = new Set<string>(Object.keys(TESTIMONY_TITLES));

export function isTestimonyKind(value: string): value is TestimonyKind {
  return KINDS.has(value);
}

export type TestimonyJob = { title: string; dot: string; national: string; exertion: string; skill: string; svp: string };
export type TestimonyHypothetical = { label: string; wording: string; offTask: string; absences: string; jobs: TestimonyJob[]; finding?: string };

export type TestimonyFacts = {
  kind: TestimonyKind;
  caseId: string;
  clientName: string;
  expertName: string;
  credentials: string;
  cv: string;
  priorTestimony: string;
  compensation: string;
  reportSigned: boolean;
  reportText: string;
  records: string[];
  dataPulls: string[];
  references: string[];
  workHistory: string;
  earnings: string;
  rfc: string;
  capacityModel: string;
  jurisdictionNote: string;
  incompleteStandards: string[];
  opposing: string[];
  hypotheticals: TestimonyHypothetical[];
  pastWork: TestimonyJob[];
  transferableSkills: string;
};

export function blankFacts(kind: TestimonyKind, caseId: string): TestimonyFacts {
  return {
    kind,
    caseId,
    clientName: "",
    expertName: "",
    credentials: "",
    cv: "",
    priorTestimony: "",
    compensation: "",
    reportSigned: false,
    reportText: "",
    records: [],
    dataPulls: [],
    references: [],
    workHistory: "",
    earnings: "",
    rfc: "",
    capacityModel: "",
    jurisdictionNote: "",
    incompleteStandards: [],
    opposing: [],
    hypotheticals: [],
    pastWork: [],
    transferableSkills: "",
  };
}

function filled(value: string | undefined | null): string {
  const text = (value ?? "").trim();
  return text || "[FILL IN]";
}

function listOrFill(items: string[], empty: string): string {
  const kept = items.map((item) => item.trim()).filter(Boolean);
  return kept.length ? kept.map((item) => `- ${item}`).join("\n") : `- [FILL IN] ${empty}`;
}

function credentialLine(label: string, credentials: string): string {
  const has = credentials.toUpperCase().includes(label);
  return `${label}: ${has ? credentials.trim() : "[FILL IN]"}`;
}

const METHOD: Record<TestimonyKind, string[]> = {
  "forensic-vocational-evaluation": [
    "State the referral question that is written in the report.",
    "Identify each record that is listed on this case.",
    "Describe the work history that is entered on this case.",
    "Compare the entered restrictions with the DOT and SCO characteristics that the report actually cites.",
    "State only the opinions that appear in the report.",
  ],
  "earning-capacity-assessment": [
    "Identify the pre-injury and post-injury earning facts that are entered.",
    "Name the capacity model only if one is selected on this case.",
    "State worklife, mitigation, and present value only where the report states them.",
    "State only the opinions that appear in the report.",
  ],
  "labor-market-analysis": [
    "State the geography that is on this case.",
    "Identify the occupations by the DOT or SOC codes entered on this case.",
    "Read the dated OEWS pull that is stored on this case, including the source and reference period.",
    "Describe employer contacts only where a contact row is entered.",
    "State only the opinions that appear in the report.",
  ],
  "forensic-file-review-rebuttal": [
    "List the records reviewed, using the record rows on this case.",
    "Quote an opposing opinion only from a verbatim quote entered on this case, with its page.",
    "State the rebuttal only as it is written in the report.",
  ],
  "transferable-skills-analysis": [
    "List the past DOT codes entered on this case.",
    "State the SVP and strength comparison that is written in the report.",
    "If the case applies SSR 82-41, say so only because that box is checked.",
    "In litigation, O*NET may be used as a crosswalk. Say that limit out loud.",
    "State only the opinions that appear in the report.",
  ],
  "expert-testimony-deposition": [
    "The opinions offered are the opinions in the report on this case.",
    "Qualifications and compensation come from the fields entered on this case.",
    "Do not add an opinion that the report does not contain.",
  ],
  "ssa-hearing": [
    "Use the DOT and the SCO only. Do not use O*NET exertion, aptitude, or temperament.",
    "Classify past relevant work from the work history saved on this case.",
    "Answer each hypothetical that is saved from the Hypo Filter, in order.",
    "Give job titles, DOT codes, and national numbers only for occupations the saved hypothetical returned.",
    "State off-task and absenteeism only from the numbers saved on that hypothetical.",
  ],
};

function jobLine(job: TestimonyJob): string {
  return `${filled(job.title)}; DOT ${filled(job.dot)}; exertion ${filled(job.exertion)}; skill ${filled(job.skill)}; SVP ${filled(job.svp)}; national number ${filled(job.national)} (DOT-level national numbers in this file are derived workbook allocations, not BLS-published DOT counts).`;
}

export function buildTestimonyScript(facts: TestimonyFacts): string {
  const title = TESTIMONY_TITLES[facts.kind];
  const reportStatus = facts.reportSigned
    ? "The Rule 26 report on this case is signed. Testimony stays inside that signed text."
    : "The Rule 26 report on this case is not signed. This script is prep only and is not an approved opinion.";
  const lines = [
    TESTIMONY_WATERMARK,
    DISCOVERABILITY_NOTE,
    "",
    `Testimony prep — ${title}`,
    `Case ${filled(facts.caseId)}. ${filled(facts.clientName)}.`,
    facts.kind === "ssa-hearing"
      ? "SSA mode. DOT and SCO only. O*NET exertion, aptitude, and temperament are not used (EM-21065 REV 2)."
      : ONET_LITIGATION_NOTE,
    reportStatus,
    "",
    "A. Qualifications voir dire",
    `Expert name: ${filled(facts.expertName)}`,
    `CV: ${filled(facts.cv)}`,
    `Credentials on the account: ${filled(facts.credentials)}`,
    credentialLine("CRC", facts.credentials),
    credentialLine("ABVE", facts.credentials),
    credentialLine("LPC", facts.credentials),
    `Prior testimony list: ${filled(facts.priorTestimony)}`,
    "",
    "B. Direct examination",
    "Methodology, in the order below. Skip a step that has no fact on this case rather than supplying one.",
    ...METHOD[facts.kind].map((step, index) => `${index + 1}. ${step}`),
    "Data sources and dates from this case:",
    listOrFill(facts.dataPulls, "No dated data pull is stored on this case."),
    "Opinions, held only as written below, and only to a reasonable degree of vocational certainty where the report itself uses that phrase.",
    "Basis: Fed. R. Evid. 702, 703, and 705. https://www.law.cornell.edu/rules/fre/rule_702 https://www.law.cornell.edu/rules/fre/rule_703 https://www.law.cornell.edu/rules/fre/rule_705",
    "The report text is the ceiling. Do not testify beyond it.",
    filled(facts.reportText),
    "",
    "C. Anticipated cross-examination",
    "Answer only from the record cited. Where the record is silent, say so and leave [FILL IN].",
    `Daubert or Frye. ${filled(facts.jurisdictionNote)} Open standard items: ${facts.incompleteStandards.length ? facts.incompleteStandards.join("; ") : "none recorded"}. Suggested answer: the method is the one written in the report, applied to the records listed there.`,
    `Data currency. ${facts.dataPulls.length ? "Use the retrieved-at date and reference period on each pull below." : "[FILL IN] The case has no dated pull."}`,
    listOrFill(facts.dataPulls, "No dated data pull is stored on this case."),
    "DOT obsolescence. The DOT copy used is the 1991 revised fourth edition and is labeled static. https://www.dol.gov/agencies/oalj/PUBLIC/DOT/REFERENCES/DOTPARTS Suggested answer: say the edition and the date, and do not describe the DOT as a current wage survey.",
    `ORS caveat. ${ORS_NOTE} Suggested answer: if ORS strength is in the file, state that difference. If ORS is not in the file, say it was not used.`,
    "Job-number methodology. BLS does not publish a count for an individual DOT code. A DOT-level number in this file is the workbook allocation already stored for that title. Live employment is the OEWS count for the SOC group. Suggested answer: say which figure is live OEWS and which figure is the derived allocation.",
    `Hypothetical assumptions. ${facts.hypotheticals.length ? "Use only the saved hypothetical wording." : "[FILL IN] No hypothetical is saved on this case."}`,
    ...facts.hypotheticals.map((item) => `- ${filled(item.label)}: ${filled(item.wording)}`),
    `Compensation and bias. Compensation entered on this case: ${filled(facts.compensation)} Suggested answer: state that figure and do not add a fee that is not written down.`,
    `Joiner analytical gap. ${facts.opposing.length ? "Opposing points entered on this case:" : "[FILL IN] No opposing quote or Joiner flag is entered on this case."}`,
    ...facts.opposing.map((item) => `- ${item}`),
    "Suggested answer: the opinion follows the steps in the report. If a step is missing from the report, say it is not in the opinion.",
  ];
  if (facts.kind === "ssa-hearing") {
    lines.push(
      "",
      "D. SSA hearing sequence",
      SSR_24_3P,
      "Past relevant work. Classify from the saved work history. Exertion, skill, and SVP come from those rows.",
      facts.pastWork.length ? facts.pastWork.map(jobLine).map((line) => `- ${line}`).join("\n") : "- [FILL IN] No past work is saved on this case.",
      `Transferability: ${filled(facts.transferableSkills)}`,
      facts.hypotheticals.length
        ? facts.hypotheticals.map((item, index) => [
          `Hypothetical ${index + 1}. ${filled(item.label)}. ${filled(item.wording)}`,
          item.jobs.length ? item.jobs.map((job) => `- ${jobLine(job)}`).join("\n") : item.finding ? `- ${item.finding}` : "- [FILL IN] This hypothetical has no saved occupations.",
          `Off-task tolerance: ${filled(item.offTask)}. Absences per month: ${filled(item.absences)}.`,
        ].join("\n")).join("\n")
        : "Hypotheticals 1–n: [FILL IN] No Hypo Filter result is saved on this case.",
      "Consistency with the DOT. Answer under SSR 24-3p, which rescinded SSR 00-4p effective January 6, 2025. Do not testify that SSR 00-4p still requires the ALJ to identify and resolve a DOT conflict.",
      "O*NET is not a source in this SSA script.",
    );
  }
  lines.push(
    "",
    "E. Key exhibits and citations",
    "Records reviewed:",
    listOrFill(facts.records, "No record row is stored on this case."),
    "Data pulls:",
    listOrFill(facts.dataPulls, "No dated data pull is stored on this case."),
    "References:",
    listOrFill(facts.references, "No reference is stored on this case."),
    `Work history: ${filled(facts.workHistory)}`,
    `Earnings: ${filled(facts.earnings)}`,
    `Restrictions: ${filled(facts.rfc)}`,
    `Capacity model: ${filled(facts.capacityModel)}`,
    "",
    "Expert edits this draft and approves it before it is used. Unapproved text stays a draft.",
    TESTIMONY_WATERMARK,
  );
  return lines.join("\n");
}

export function scriptStaysInsideFacts(source: string, candidate: string): boolean {
  if (!candidate.includes(TESTIMONY_WATERMARK)) return false;
  const sourceFills = source.split("[FILL IN]").length - 1;
  const candidateFills = candidate.split("[FILL IN]").length - 1;
  if (candidateFills < sourceFills) return false;
  const numbers = candidate.match(/\d+/g) ?? [];
  return numbers.every((value) => source.includes(value));
}
