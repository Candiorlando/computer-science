// Hypothetical filter for vocational-expert testimony.
// Job rows are the public-domain DOT identity plus the 2024 national
// counts from the case workbook. Strength and frequency codes follow
// the Dictionary of Occupational Titles / Selected Characteristics of
// Occupations (not present, occasional, frequent, constant).

import table from "../data/ve-job-numbers.json";

export type Exertion = "sedentary" | "light" | "medium" | "heavy" | "very-heavy";
export type Freq = "n" | "o" | "f" | "c";
export type SkillLevel = "unskilled" | "semi-skilled" | "skilled";
export type AgeCategory =
  | "younger"
  | "closely-approaching-advanced"
  | "advanced"
  | "closely-approaching-retirement";
export type EducationLevel =
  | "illiterate"
  | "limited-english"
  | "marginal"
  | "limited"
  | "high-school";
export type CaseType =
  | "ssa-disability"
  | "workers-comp"
  | "personal-injury"
  | "ltd"
  | "divorce-family";
export type ContactLimit = "none" | "occasional" | "frequent";

export type JobRow = {
  dot: string;
  title: string;
  svp: number;
  strength: Exertion;
  national: number | null;
  climb?: Freq;
  balance?: Freq;
  stoop?: Freq;
  kneel?: Freq;
  crouch?: Freq;
  crawl?: Freq;
  reach?: Freq;
  handle?: Freq;
  finger?: Freq;
  feel?: Freq;
};

export type PastWork = {
  id: string;
  military: boolean;
  branch: string;
  title: string;
  dot: string;
  svp: number;
  skill: SkillLevel;
  exertionGenerally: Exertion;
  exertionActually: Exertion;
  tasks: string;
  acquiredSkills: string;
};

export type RfcLimits = {
  exertion: Exertion;
  climb: Freq;
  balance: Freq;
  stoop: Freq;
  kneel: Freq;
  crouch: Freq;
  crawl: Freq;
  reach: Freq;
  handle: Freq;
  finger: Freq;
  feel: Freq;
  visual: string;
  communicative: string;
  heights: boolean;
  movingMachinery: boolean;
  noise: boolean;
  pulmonaryIrritants: boolean;
  simpleRoutine: boolean;
  contactPublic: ContactLimit;
  contactCoworkers: ContactLimit;
  contactSupervisors: ContactLimit;
  offTaskPercent: number;
  absencesPerMonth: number;
};

export type CaseLocation = {
  street: string;
  zip: string;
  city: string;
  county: string;
  state: string;
  stateFips: string;
  cbsa: string;
  areaName: string;
};

export type VocationalProfile = {
  caseId: string;
  clientName: string;
  caseType: CaseType;
  ageCategory: AgeCategory;
  education: EducationLevel;
  transferableSkills: string;
  pastWork: PastWork[];
  location: CaseLocation;
};

export type Hypothetical = {
  id: string;
  label: string;
  limits: RfcLimits;
  wording: string;
};

export type PastWorkFinding = {
  id: string;
  title: string;
  dot: string;
  national: number | null;
  generally: string;
  actually: string;
};

export type LevelTally = {
  count: number;
  national: number;
  withinCount: number;
  withinNational: number;
};

export type ClassifiedJob = JobRow & { withinHypothetical: boolean };

export type FilterResult = {
  id: string;
  label: string;
  wording: string;
  precludedAll: boolean;
  reason: string;
  pastWork: PastWorkFinding[];
  otherWork: ClassifiedJob[];
  otherCount: number;
  nationalTotal: number;
  byExertion: { exertion: Exertion; tally: LevelTally }[];
  bySkill: { skill: SkillLevel; tally: LevelTally }[];
  bySvp: { svp: number; tally: LevelTally }[];
};

export const EXERTION_ORDER: Exertion[] = [
  "sedentary",
  "light",
  "medium",
  "heavy",
  "very-heavy",
];

export const SKILL_ORDER: SkillLevel[] = ["unskilled", "semi-skilled", "skilled"];

export const SVP_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

const EXERT_RANK: Record<Exertion, number> = {
  sedentary: 1,
  light: 2,
  medium: 3,
  heavy: 4,
  "very-heavy": 5,
};

const FREQ_RANK: Record<Freq, number> = { n: 0, o: 1, f: 2, c: 3 };

export const EXERTION_LABEL: Record<Exertion, string> = {
  sedentary: "sedentary",
  light: "light",
  medium: "medium",
  heavy: "heavy",
  "very-heavy": "very heavy",
};

export const FREQ_LABEL: Record<Freq, string> = {
  n: "never",
  o: "occasional",
  f: "frequent",
  c: "constant",
};

export const AGE_LABEL: Record<AgeCategory, string> = {
  younger: "a younger individual",
  "closely-approaching-advanced": "an individual closely approaching advanced age",
  advanced: "an individual of advanced age",
  "closely-approaching-retirement": "an individual closely approaching retirement age",
};

export const EDUCATION_LABEL: Record<EducationLevel, string> = {
  illiterate: "illiterate",
  "limited-english": "unable to communicate in English",
  marginal: "a marginal education",
  limited: "a limited education",
  "high-school": "a high school education or above",
};

export const CASE_TYPE_LABEL: Record<CaseType, string> = {
  "ssa-disability": "SSA disability",
  "workers-comp": "Workers' compensation",
  "personal-injury": "Personal injury",
  ltd: "Long-term disability",
  "divorce-family": "Divorce / family law",
};

/** Titles SSA has asked experts to explain before citing as ordinary examples. */
export const EXPLAIN_BEFORE_CITING = new Set([
  "209.587-010",
  "239.687-014",
  "249.587-014",
  "249.587-018",
  "318.687-018",
  "379.367-010",
  "521.687-010",
]);

export const jobs = table.occupations as JobRow[];

export function skillFromSvp(svp: number): SkillLevel {
  if (svp <= 2) return "unskilled";
  if (svp <= 4) return "semi-skilled";
  return "skilled";
}

export function ageCategoryFromDob(dob: string, on = new Date("2026-12-15")): AgeCategory {
  const born = new Date(dob);
  let age = on.getFullYear() - born.getFullYear();
  const month = on.getMonth() - born.getMonth();
  if (month < 0 || (month === 0 && on.getDate() < born.getDate())) age -= 1;
  if (age >= 60) return "closely-approaching-retirement";
  if (age >= 55) return "advanced";
  if (age >= 50) return "closely-approaching-advanced";
  return "younger";
}

export function searchJobs(query: string, limit = 8): JobRow[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  return jobs
    .filter((job) => job.title.toLowerCase().includes(q) || job.dot.includes(q))
    .slice(0, limit);
}

export function lookupJob(dot: string): JobRow | undefined {
  const clean = dot.trim();
  return jobs.find((job) => job.dot === clean);
}

const PHYSICAL: (keyof RfcLimits & keyof JobRow)[] = [
  "climb",
  "balance",
  "stoop",
  "kneel",
  "crouch",
  "crawl",
  "reach",
  "handle",
  "finger",
  "feel",
];

export function precludesAllWork(limits: RfcLimits): string | null {
  if (limits.offTaskPercent > 10) {
    return "Off-task behavior above 10% exceeds what competitive unskilled work customarily tolerates, so the hypothetical precludes work.";
  }
  if (limits.absencesPerMonth > 1) {
    return "More than one absence a month exceeds what competitive work customarily tolerates, so the hypothetical precludes work.";
  }
  return null;
}

function demandExceeds(required: Freq | undefined, allowed: Freq): boolean {
  if (!required) return false;
  return FREQ_RANK[required] > FREQ_RANK[allowed];
}

function passesPhysical(job: JobRow, limits: RfcLimits): boolean {
  for (const key of PHYSICAL) {
    if (demandExceeds(job[key], limits[key])) return false;
  }
  return true;
}

/** True when this occupation is inside the hypothetical's exertion and skill ceiling. */
export function withinHypothetical(job: JobRow, limits: RfcLimits): boolean {
  if (EXERT_RANK[job.strength] > EXERT_RANK[limits.exertion]) return false;
  if ((limits.simpleRoutine || limits.offTaskPercent > 5) && job.svp > 2) return false;
  return passesPhysical(job, limits);
}

export function jobFits(job: JobRow, limits: RfcLimits): boolean {
  return withinHypothetical(job, limits);
}

function emptyTally(): LevelTally {
  return { count: 0, national: 0, withinCount: 0, withinNational: 0 };
}

function addJob(tally: LevelTally, job: ClassifiedJob) {
  const national = job.national ?? 0;
  tally.count += 1;
  tally.national += national;
  if (job.withinHypothetical) {
    tally.withinCount += 1;
    tally.withinNational += national;
  }
}

function freqPhrase(label: string, freq: Freq): string | null {
  if (freq === "c") return null;
  if (freq === "n") return `no ${label}`;
  return `${FREQ_LABEL[freq]} ${label}`;
}

export function describeLimits(limits: RfcLimits): string {
  const parts = [`${EXERTION_LABEL[limits.exertion]} work`];
  const postural = [
    freqPhrase("climbing", limits.climb),
    freqPhrase("balancing", limits.balance),
    freqPhrase("stooping", limits.stoop),
    freqPhrase("kneeling", limits.kneel),
    freqPhrase("crouching", limits.crouch),
    freqPhrase("crawling", limits.crawl),
  ].filter(Boolean);
  const manipulative = [
    freqPhrase("reaching", limits.reach),
    freqPhrase("handling", limits.handle),
    freqPhrase("fingering", limits.finger),
    freqPhrase("feeling", limits.feel),
  ].filter(Boolean);
  if (postural.length) parts.push(postural.join(", "));
  if (manipulative.length) parts.push(manipulative.join(", "));
  if (limits.simpleRoutine) parts.push("simple routine tasks");
  if (limits.contactPublic !== "frequent") {
    parts.push(`${limits.contactPublic} contact with the public`);
  }
  if (limits.contactCoworkers !== "frequent") {
    parts.push(`${limits.contactCoworkers} contact with coworkers`);
  }
  if (limits.contactSupervisors !== "frequent") {
    parts.push(`${limits.contactSupervisors} contact with supervisors`);
  }
  if (limits.heights) parts.push("no exposure to heights");
  if (limits.movingMachinery) parts.push("no moving machinery");
  if (limits.noise) parts.push("no loud noise");
  if (limits.pulmonaryIrritants) parts.push("no pulmonary irritants");
  if (limits.visual.trim()) parts.push(limits.visual.trim());
  if (limits.communicative.trim()) parts.push(limits.communicative.trim());
  if (limits.offTaskPercent > 0) parts.push(`off task ${limits.offTaskPercent}% of the workday`);
  if (limits.absencesPerMonth > 0) {
    parts.push(`${limits.absencesPerMonth} absence${limits.absencesPerMonth === 1 ? "" : "s"} a month`);
  }
  return parts.join("; ");
}

export function testimonyWording(profile: VocationalProfile, limits: RfcLimits, index: number): string {
  const who = `${AGE_LABEL[profile.ageCategory]} with ${EDUCATION_LABEL[profile.education]}`;
  return `Hypothetical ${index}. Assume ${who}, and the vocational profile already classified. The person is limited to ${describeLimits(limits)}. Could this person perform any past relevant work as generally performed, and as actually performed? If not, is there other work in the national economy?`;
}

export function openRfc(exertion: Exertion): RfcLimits {
  return {
    exertion,
    climb: "c",
    balance: "c",
    stoop: "c",
    kneel: "c",
    crouch: "c",
    crawl: "c",
    reach: "c",
    handle: "c",
    finger: "c",
    feel: "c",
    visual: "",
    communicative: "",
    heights: false,
    movingMachinery: false,
    noise: false,
    pulmonaryIrritants: false,
    simpleRoutine: false,
    contactPublic: "frequent",
    contactCoworkers: "frequent",
    contactSupervisors: "frequent",
    offTaskPercent: 0,
    absencesPerMonth: 0,
  };
}

function stepDown(exertion: Exertion): Exertion {
  if (exertion === "very-heavy") return "heavy";
  if (exertion === "heavy") return "medium";
  if (exertion === "medium") return "light";
  return "sedentary";
}

export function standardSequence(
  profile: VocationalProfile,
  base: RfcLimits,
): Hypothetical[] {
  const first = { ...base };
  const second: RfcLimits = {
    ...first,
    stoop: "o",
    kneel: "o",
    crouch: "o",
    crawl: "o",
    climb: "o",
  };
  const third: RfcLimits = {
    ...second,
    exertion: stepDown(second.exertion),
    simpleRoutine: true,
    contactPublic: "occasional",
  };
  const fourth: RfcLimits = {
    ...third,
    offTaskPercent: 15,
    absencesPerMonth: 2,
  };
  const limits = [first, second, third, fourth];
  return limits.map((item, index) => ({
    id: `h${index + 1}`,
    label: `Hypothetical ${index + 1}`,
    limits: item,
    wording: testimonyWording(profile, item, index + 1),
  }));
}

function pastFinding(work: PastWork, limits: RfcLimits, precluded: string | null): PastWorkFinding {
  const national = work.dot ? lookupJob(work.dot)?.national ?? null : null;
  if (precluded) {
    return { id: work.id, title: work.title, dot: work.dot, national, generally: precluded, actually: "" };
  }
  const classified = work.dot ? lookupJob(work.dot) : undefined;
  const generalExertion = classified?.strength ?? work.exertionGenerally;
  const generalOk = EXERT_RANK[generalExertion] <= EXERT_RANK[limits.exertion]
    && (!limits.simpleRoutine || (classified ? classified.svp <= 2 : work.svp <= 2))
    && (!classified || jobFits(classified, limits));
  const actualOk = EXERT_RANK[work.exertionActually] <= EXERT_RANK[limits.exertion];
  const basis = work.military
    ? "Classified from the described tasks and skills, not from the military title alone. "
    : "";
  return {
    id: work.id,
    title: work.title,
    dot: work.dot,
    national,
    generally: generalOk
      ? `${basis}Able to perform as generally performed (${EXERTION_LABEL[generalExertion]}${work.dot ? `, DOT ${work.dot}` : ", no DOT assigned"}).`
      : `${basis}Not able to perform as generally performed.`,
    actually: actualOk
      ? `Able to perform as actually performed (${EXERTION_LABEL[work.exertionActually]}).`
      : `Not able to perform as actually performed (${EXERTION_LABEL[work.exertionActually]} exceeds the hypothetical).`,
  };
}

export function filterHypothetical(
  profile: VocationalProfile,
  hypothetical: Hypothetical,
): FilterResult {
  const precluded = precludesAllWork(hypothetical.limits);
  const pastWork = profile.pastWork.map((work) => pastFinding(work, hypothetical.limits, precluded));
  const pastDots = new Set(profile.pastWork.map((work) => work.dot).filter(Boolean));
  const otherWork: ClassifiedJob[] = jobs
    .filter((job) => !pastDots.has(job.dot) && (precluded || passesPhysical(job, hypothetical.limits)))
    .map((job) => ({
      ...job,
      withinHypothetical: !precluded && withinHypothetical(job, hypothetical.limits),
    }))
    .sort((a, b) => {
      const exert = EXERT_RANK[a.strength] - EXERT_RANK[b.strength];
      if (exert !== 0) return exert;
      if (a.svp !== b.svp) return a.svp - b.svp;
      return (b.national ?? 0) - (a.national ?? 0);
    });
  const byExertion = EXERTION_ORDER.map((exertion) => {
    const tally = emptyTally();
    for (const job of otherWork) if (job.strength === exertion) addJob(tally, job);
    return { exertion, tally };
  });
  const bySkill = SKILL_ORDER.map((skill) => {
    const tally = emptyTally();
    for (const job of otherWork) if (skillFromSvp(job.svp) === skill) addJob(tally, job);
    return { skill, tally };
  });
  const bySvp = SVP_LEVELS.map((svp) => {
    const tally = emptyTally();
    for (const job of otherWork) if (job.svp === svp) addJob(tally, job);
    return { svp, tally };
  });
  const within = otherWork.filter((job) => job.withinHypothetical);
  const nationalTotal = within.reduce((sum, job) => sum + (job.national ?? 0), 0);
  return {
    id: hypothetical.id,
    label: hypothetical.label,
    wording: hypothetical.wording,
    precludedAll: Boolean(precluded),
    reason: precluded
      ? precluded
      : `${within.length} occupations fall inside this hypothetical, across ${byExertion.filter((row) => row.tally.withinCount > 0).length} exertional levels and ${bySvp.filter((row) => row.tally.withinCount > 0).length} SVP levels. The tables below still list every level. DOT-level job figures are derived estimates, not BLS-published DOT counts.`,
    pastWork,
    otherWork,
    otherCount: within.length,
    nationalTotal,
    byExertion,
    bySkill,
    bySvp,
  };
}

export const MILITARY_TASK_EXAMPLE = {
  branch: "US Army",
  title: "Infantryman",
  tasks: "Foot patrol, weapons maintenance, land navigation, team movement, and physical readiness.",
  acquiredSkills: "Security awareness, equipment care, stamina, and teamwork. These are skills to classify. The military title is not itself a DOT occupation.",
};

export function demoProfile(): VocationalProfile {
  const cashier = lookupJob("211.462-010");
  return {
    caseId: "VR-DEMO-0002",
    clientName: "Avery Chen",
    caseType: "ssa-disability",
    ageCategory: "younger",
    education: "high-school",
    transferableSkills: "No transferable skills. Past work is unskilled, SVP 2.",
    location: {
      street: "",
      zip: "60601",
      city: "Chicago",
      county: "Cook",
      state: "IL",
      stateFips: "17",
      cbsa: "16980",
      areaName: "Chicago-Naperville-Elgin, IL-IN",
    },
    pastWork: [
      {
        id: "pw-cashier",
        military: false,
        branch: "",
        title: cashier?.title ?? "Cashier",
        dot: "211.462-010",
        svp: cashier?.svp ?? 2,
        skill: "unskilled",
        exertionGenerally: cashier?.strength ?? "light",
        exertionActually: "light",
        tasks: "Operate a register, make change, and bag merchandise in a retail setting.",
        acquiredSkills: "None that transfer. Unskilled work does not produce transferable skills.",
      },
    ],
  };
}
