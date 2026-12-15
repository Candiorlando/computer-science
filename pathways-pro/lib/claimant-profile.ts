// Versioned claimant profiles. Each version stays on one case id.
// The demo profile is the fictional Avery Chen record already in the app.

import {
  filterHypothetical,
  type FilterResult,
  type Hypothetical,
  type RfcLimits,
  type VocationalProfile,
} from "./hypo-filter";

export const PROFILE_KEY = "pathways-pro:claimant-profiles-v1";

export type ClaimantProfileVersion = {
  id: string;
  savedAt: string;
  caseId: string;
  profile: VocationalProfile;
  rfc: RfcLimits;
};

export type ProfileStore = Record<string, ClaimantProfileVersion[]>;

export function versionsForCase(store: ProfileStore, caseId: string): ClaimantProfileVersion[] {
  return (store[caseId] ?? []).slice().sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

export function addProfileVersion(store: ProfileStore, input: { profile: VocationalProfile; rfc: RfcLimits; savedAt?: string }): ProfileStore {
  const caseId = input.profile.caseId.trim();
  const version: ClaimantProfileVersion = {
    id: `cp-${input.savedAt ?? Date.now()}`,
    savedAt: input.savedAt ?? new Date().toISOString(),
    caseId,
    profile: { ...input.profile, caseId, pastWork: input.profile.pastWork.map((work) => ({ ...work })) },
    rfc: { ...input.rfc },
  };
  const next = { ...store, [caseId]: [version, ...(store[caseId] ?? [])].slice(0, 20) };
  return next;
}

export function loadProfileVersions(caseId: string): ClaimantProfileVersion[] {
  if (typeof window === "undefined") return [];
  try {
    const store = JSON.parse(window.localStorage.getItem(PROFILE_KEY) || "{}") as ProfileStore;
    return versionsForCase(store, caseId);
  } catch {
    return [];
  }
}

export function saveProfileVersion(profile: VocationalProfile, rfc: RfcLimits): ClaimantProfileVersion {
  const store = readStore();
  const next = addProfileVersion(store, { profile, rfc });
  window.localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
  return versionsForCase(next, profile.caseId)[0]!;
}

function readStore(): ProfileStore {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(PROFILE_KEY) || "{}") as ProfileStore;
  } catch {
    return {};
  }
}

export function cloneHypothetical(item: Hypothetical): Hypothetical {
  return {
    id: `h-${Math.random().toString(36).slice(2, 8)}`,
    label: `${item.label} copy`,
    wording: item.wording,
    limits: { ...item.limits },
  };
}

export type CompareJob = { title: string; dot: string; exertion: string; svp: number };
export type CompareColumn = {
  id: string;
  label: string;
  remaining: CompareJob[];
  dropped: CompareJob[];
  remainingCount: number;
  droppedCount: number;
};

function slim(job: { title: string; dot: string; strength: string; svp: number }): CompareJob {
  return { title: job.title, dot: job.dot, exertion: job.strength, svp: job.svp };
}

export function compareHypotheticals(results: FilterResult[], limit = 12): CompareColumn[] {
  return results.map((result, index) => {
    const remaining = result.otherWork.filter((job) => job.withinHypothetical);
    const previous = index === 0 ? [] : results[index - 1]!.otherWork.filter((job) => job.withinHypothetical);
    const still = new Set(remaining.map((job) => job.dot));
    const dropped = previous.filter((job) => !still.has(job.dot));
    return {
      id: result.id,
      label: result.label,
      remaining: remaining.slice(0, limit).map(slim),
      dropped: dropped.slice(0, limit).map(slim),
      remainingCount: remaining.length,
      droppedCount: dropped.length,
    };
  });
}

export function comparisonText(columns: CompareColumn[], yearLabel: string, retrievedAt: string): string {
  const lines = [
    `Side-by-side hypothetical comparison. Data year ${yearLabel}. Pull ${retrievedAt || "[FILL IN]"}.`,
    ...columns.flatMap((column, index) => [
      column.label,
      `${column.remainingCount} occupations remain.`,
      ...column.remaining.map((job) => `${job.title} DOT ${job.dot} ${job.exertion} SVP ${job.svp}`),
      index === 0 ? "No prior hypothetical to drop jobs from." : `${column.droppedCount} occupations dropped from the previous hypothetical.`,
      ...column.dropped.map((job) => `Dropped ${job.title} DOT ${job.dot} ${job.exertion} SVP ${job.svp}`),
    ]),
  ];
  return lines.join("\n");
}

export function resultsFor(profile: VocationalProfile, hypotheticals: Hypothetical[]): FilterResult[] {
  return hypotheticals.map((item) => filterHypothetical(profile, item));
}
