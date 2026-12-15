// Counselor-created cases. Email is stored as a preference only.
// Nothing in this module sends a message.

import type { CaseType, VocationalProfile } from "./hypo-filter";
import { STATE_FIPS } from "./labor-market";
import { findClientByCaseId, getAllClients, saveClientRecord, type ClientUser } from "./users";

export type CaseKind = "vocational-rehabilitation" | "forensic";
export type ForensicSubtype = NonNullable<ClientUser["forensicSubtype"]>;

export const FORENSIC_SUBTYPE_LABEL: Record<ForensicSubtype, string> = {
  "ssa-ve": "SSA vocational expert",
  "workers-comp": "Workers' compensation",
  "personal-injury": "Personal injury",
  ltd: "Long-term disability",
  "family-law": "Family law",
};

export interface NewCaseInput {
  name: string;
  email?: string;
  phone?: string;
  dob?: string;
  street?: string;
  city?: string;
  county?: string;
  state?: string;
  zip?: string;
  caseKind: CaseKind;
  forensicSubtype?: ForensicSubtype | "";
  referralSource?: string;
  claimNumber?: string;
  referralDate?: string;
  onsetDate?: string;
  hearingDate?: string;
  dueDate?: string;
  emailClient?: boolean;
  goal?: string;
}

export type NewCaseResult =
  | { ok: true; client: ClientUser; emailSent: false }
  | { ok: false; error: string };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function allocateCaseId(kind: CaseKind, existing: string[], year = new Date().getFullYear()): string {
  const prefix = kind === "forensic" ? "FN" : "VR";
  const pattern = new RegExp(`^${prefix}-${year}-(\\d+)$`);
  let max = 0;
  for (const id of existing) {
    const match = id.match(pattern);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `${prefix}-${year}-${String(max + 1).padStart(4, "0")}`;
}

export function buildNewCase(
  input: NewCaseInput,
  counselor: { email: string; name: string; credentials?: string },
  existingCaseIds: string[],
): NewCaseResult {
  const name = input.name.trim();
  if (!name) return { ok: false, error: "Client name is required." };
  const contactEmail = input.email?.trim().toLowerCase() ?? "";
  if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
    return { ok: false, error: "Enter a valid email address, or leave it blank." };
  }
  const emailClient = input.emailClient === true;
  if (emailClient && !contactEmail) {
    return { ok: false, error: "Add an email address before choosing to email the client." };
  }
  if (input.caseKind === "forensic" && !input.forensicSubtype) {
    return { ok: false, error: "Choose the forensic case type." };
  }
  if (input.dob && !DATE.test(input.dob)) return { ok: false, error: "Enter the date of birth as YYYY-MM-DD." };
  for (const [label, value] of [
    ["Referral date", input.referralDate],
    ["Onset date", input.onsetDate],
    ["Hearing date", input.hearingDate],
    ["Due date", input.dueDate],
  ] as const) {
    if (value && !DATE.test(value)) return { ok: false, error: `${label} must be YYYY-MM-DD.` };
  }
  const zip = input.zip?.trim() ?? "";
  if (zip && !/^\d{5}$/.test(zip)) return { ok: false, error: "ZIP must be 5 digits, or left blank." };
  const state = (input.state ?? "").trim().toUpperCase();
  if (state && !/^[A-Z]{2}$/.test(state)) return { ok: false, error: "State must be a 2-letter abbreviation." };

  const caseId = allocateCaseId(input.caseKind, existingCaseIds);
  const recordKey = contactEmail || `no-email.${caseId.toLowerCase()}@cases.local`;
  const client: ClientUser = {
    email: recordKey,
    contactEmail: contactEmail || undefined,
    password: "portal-not-issued",
    name,
    phone: input.phone?.trim() || undefined,
    dob: input.dob?.trim() || "",
    caseId,
    counselorEmail: counselor.email,
    counselorName: counselor.credentials ? `${counselor.name}, ${counselor.credentials}` : counselor.name,
    goal: input.goal?.trim() || (input.caseKind === "forensic" ? FORENSIC_SUBTYPE_LABEL[input.forensicSubtype as ForensicSubtype] : "To be determined with counselor"),
    status: "Intake",
    progress: 0,
    role: "client",
    nextAppt: "None scheduled",
    caseKind: input.caseKind,
    forensicSubtype: input.caseKind === "forensic" ? (input.forensicSubtype as ForensicSubtype) : undefined,
    referralSource: input.referralSource?.trim() || undefined,
    claimNumber: input.claimNumber?.trim() || undefined,
    location: {
      street: input.street?.trim() ?? "",
      zip,
      city: input.city?.trim() ?? "",
      county: input.county?.trim() ?? "",
      state,
    },
    dates: {
      referral: input.referralDate || undefined,
      onset: input.onsetDate || undefined,
      hearing: input.hearingDate || undefined,
      due: input.dueDate || undefined,
    },
    emailClient,
    emailStatus: emailClient ? "opted-in-not-sent" : "not-requested",
  };
  return { ok: true, client, emailSent: false };
}

export function createCounselorCase(
  input: NewCaseInput,
  counselor: { email: string; name: string; credentials?: string },
): NewCaseResult {
  const existing = Object.values(getAllClients()).map((client) => client.caseId);
  const built = buildNewCase(input, counselor, existing);
  if (!built.ok) return built;
  if (findClientByCaseId(built.client.caseId)) {
    return { ok: false, error: "That case id is already in use." };
  }
  saveClientRecord(built.client);
  return built;
}

const SUBTYPE_TO_HEARING: Record<ForensicSubtype, CaseType> = {
  "ssa-ve": "ssa-disability",
  "workers-comp": "workers-comp",
  "personal-injury": "personal-injury",
  ltd: "ltd",
  "family-law": "divorce-family",
};

export function profileForClient(client: ClientUser): VocationalProfile {
  const state = client.location?.state ?? "";
  return {
    caseId: client.caseId,
    clientName: client.name,
    caseType: client.forensicSubtype ? SUBTYPE_TO_HEARING[client.forensicSubtype] : "ssa-disability",
    ageCategory: "younger",
    education: "high-school",
    transferableSkills: "",
    pastWork: [],
    location: {
      street: client.location?.street ?? "",
      zip: client.location?.zip ?? "",
      city: client.location?.city ?? "",
      county: client.location?.county ?? "",
      state,
      stateFips: STATE_FIPS[state] ?? "",
      cbsa: "",
      areaName: "",
    },
  };
}
