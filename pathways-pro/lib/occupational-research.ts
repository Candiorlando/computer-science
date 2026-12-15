// PathwaysPro Occupational Research. Public DOT/SCO fields, the 2018 SOC
// bridge, and live BLS figures. No commercial job-browser data.

import { jobs, skillFromSvp, type Exertion, type JobRow } from "./hypo-filter";
import { primarySoc, socsForDot } from "./labor-market";
import { formatReferences, staticFilterSources } from "./live-data/source";

export type ResearchMode = "ssa" | "litigation";

export const RESEARCH_NAME = "PathwaysPro Occupational Research";

export const ORS_STRENGTH_NOTE = "ORS “light” means lifting up to 25 pounds. SSA light work is lifting no more than 20 pounds.";

export const APPORTIONMENT =
  "BLS does not publish a job count for an individual DOT code. The DOT-level figure is the existing workbook allocation for that title. Live employment is the OEWS count for the whole 2018 SOC group. This allocation is not a new split of the SOC total.";

export const ONET_ATTRIBUTION =
  "O*NET data, when shown, is used under CC BY 4.0. Attribute the U.S. Department of Labor, Employment and Training Administration. O*NET OnLine: https://www.onetonline.org/";

const EXERT_RANK: Record<Exertion, number> = {
  sedentary: 1,
  light: 2,
  medium: 3,
  heavy: 4,
  "very-heavy": 5,
};

export type OccupationQuery = {
  text: string;
  dot: string;
  soc: string;
  industry: string;
};

export function searchOccupations(query: OccupationQuery): JobRow[] {
  const text = query.text.trim().toLowerCase();
  const dot = query.dot.trim();
  const soc = query.soc.trim();
  void query.industry;
  return jobs.filter((job) => {
    if (dot && !job.dot.startsWith(dot)) return false;
    if (text && !`${job.title} ${job.dot}`.toLowerCase().includes(text)) return false;
    if (soc) {
      const links = socsForDot(job.dot).map((link) => link.soc);
      if (!links.some((code) => code.startsWith(soc))) return false;
    }
    return true;
  }).slice(0, 40);
}

export type OccupationDetail = {
  job: JobRow;
  soc: { soc: string; title: string }[];
  present: string[];
  absent: string[];
};

const PRESENT_FIELDS: { key: keyof JobRow; label: string }[] = [
  { key: "strength", label: "Strength" },
  { key: "svp", label: "SVP" },
  { key: "climb", label: "Climbing" },
  { key: "stoop", label: "Stooping" },
  { key: "kneel", label: "Kneeling" },
  { key: "crouch", label: "Crouching" },
  { key: "reach", label: "Reaching" },
  { key: "handle", label: "Handling" },
  { key: "finger", label: "Fingering" },
];

export function occupationDetail(dot: string): OccupationDetail | null {
  const job = jobs.find((item) => item.dot === dot);
  if (!job) return null;
  const present = PRESENT_FIELDS.filter((field) => job[field.key] != null).map((field) => field.label);
  const absent = [
    "GED reasoning, math, and language",
    "Aptitudes",
    "Temperaments",
    "Work fields",
    "MPSMS",
    "Full 1991 DOT narrative",
    "Alternate titles",
  ].filter((label) => label !== "Strength" && !present.includes(label));
  return { job, soc: socsForDot(job.dot), present, absent };
}

export type CapacityProfile = {
  strength: Exertion;
  maxSvp: number;
};

export function residualOccupations(profile: CapacityProfile): JobRow[] {
  return jobs.filter((job) => EXERT_RANK[job.strength] <= EXERT_RANK[profile.strength] && job.svp <= profile.maxSvp);
}

export type TransferHit = {
  job: JobRow;
  reason: string;
};

export function transferableOccupations(dots: string[], mode: "ssr-82-41" | "litigation"): { note: string; hits: TransferHit[] } {
  const sources = dots.map((dot) => jobs.find((job) => job.dot === dot)).filter((job): job is JobRow => Boolean(job));
  if (!sources.length) return { note: "No bundled DOT code matched the work history.", hits: [] };
  if (mode === "ssr-82-41" && sources.every((job) => job.svp <= 2)) {
    return {
      note: "SSR 82-41 mode: unskilled past work (SVP 1 or 2) does not transfer skills. No occupations are listed.",
      hits: [],
    };
  }
  const hits: TransferHit[] = [];
  const seen = new Set(sources.map((job) => job.dot));
  for (const source of sources) {
    if (mode === "ssr-82-41" && source.svp <= 2) continue;
    const soc = primarySoc(source.dot);
    const major = soc?.soc.slice(0, 2);
    for (const job of jobs) {
      if (seen.has(job.dot)) continue;
      if (job.svp > source.svp || EXERT_RANK[job.strength] > EXERT_RANK[source.strength]) continue;
      if (mode === "ssr-82-41" && job.svp < 3) continue;
      const jobSoc = primarySoc(job.dot);
      if (major && jobSoc && jobSoc.soc.slice(0, 2) !== major) continue;
      seen.add(job.dot);
      hits.push({
        job,
        reason: `Same 2018 SOC major group as ${source.dot}, SVP ${job.svp} (${skillFromSvp(job.svp)}) not above ${source.svp}, strength ${job.strength} not above ${source.strength}.`,
      });
      if (hits.length === 25) break;
    }
  }
  return {
    note: mode === "ssr-82-41"
      ? "SSR 82-41 mode transfers skills, not traits. Unskilled past work is excluded. Work fields and MPSMS are not in the bundled extract, so they are not scored."
      : "Litigation mode ranks bundled DOT titles by 2018 SOC major group, SVP, and strength. Work fields and MPSMS are not in the bundled extract, so they are not scored.",
    hits,
  };
}

export function researchExport(input: {
  caseId: string;
  mode: ResearchMode;
  body: string;
}): string {
  const modeLine = input.mode === "ssa"
    ? "SSA mode: DOT and SCO only. O*NET exertion, aptitude, and temperament are hidden (EM-21065 REV 2)."
    : "Litigation mode: an O*NET crosswalk may be used. It is not an SSA disability determination.";
  return [
    RESEARCH_NAME,
    `Case ${input.caseId}`,
    modeLine,
    APPORTIONMENT,
    ORS_STRENGTH_NOTE,
    input.mode === "litigation" ? ONET_ATTRIBUTION : "",
    "",
    input.body,
    "",
    "References",
    formatReferences(staticFilterSources()),
  ].filter((line) => line !== "").join("\n");
}

const SAVE_KEY = "pathways-pro:occupational-research-v1";

export type SavedResearch = { caseId: string; savedAt: string; text: string };

export function loadSavedResearch(caseId: string): SavedResearch[] {
  if (typeof window === "undefined") return [];
  try {
    const all = JSON.parse(window.localStorage.getItem(SAVE_KEY) || "{}") as Record<string, SavedResearch[]>;
    return all[caseId] ?? [];
  } catch {
    return [];
  }
}

export function saveResearch(entry: SavedResearch) {
  const all = JSON.parse(window.localStorage.getItem(SAVE_KEY) || "{}") as Record<string, SavedResearch[]>;
  all[entry.caseId] = [entry, ...(all[entry.caseId] ?? [])].slice(0, 8);
  window.localStorage.setItem(SAVE_KEY, JSON.stringify(all));
}
