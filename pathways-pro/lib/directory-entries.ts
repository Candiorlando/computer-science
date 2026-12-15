// Counselor-added directory records. Saving writes the org only.
// This module does not send email or contact the organization.

import {
  getBusinessOrg,
  loadBusinessOrgs,
  saveBusinessOrgs,
  getVendorOrg,
  loadVendorOrgs,
  saveVendorOrgs,
  type BusinessOrg,
  type VendorOrg,
} from "./business-portal";
import {
  getPartnerOrg,
  loadOpportunities,
  loadPartnerOrgs,
  saveOpportunities,
  savePartnerOrgs,
  type Opportunity,
  type PartnerOrg,
} from "./employment-partners";
import type { PartnerOrgType, VendorType } from "./users";

export type DirectoryKind = "vendor" | "business" | "partner";

export interface DirectoryInput {
  legalName: string;
  contact?: string;
  email?: string;
  phone?: string;
  street?: string;
  city?: string;
  state?: string;
  zip?: string;
  website?: string;
  notes?: string;
  vendorType?: VendorType;
  stateVendorId?: string;
  serviceCategories?: string;
  rateNotes?: string;
  industry?: string;
  size?: BusinessOrg["size"];
  businessStatus?: BusinessOrg["status"];
  vendorStatus?: VendorOrg["status"];
  contractInfo?: string;
  partnerOrgType?: PartnerOrgType;
  partnerStatus?: PartnerOrg["status"];
  customizedEmployment?: boolean;
  supportedEmployment?: boolean;
  hiringNeeds?: string;
  openingTitle?: string;
  openingWage?: string;
}

export type DirectoryResult =
  | { ok: true; id: string; emailSent: false }
  | { ok: false; error: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function slugifyName(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

export function directoryId(prefix: string, name: string, existing: string[]): string {
  const base = `${prefix}-${slugifyName(name) || "entry"}`;
  if (!existing.includes(base)) return base;
  let n = 2;
  while (existing.includes(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

function shared(input: DirectoryInput): { ok: false; error: string } | { ok: true; city: string; state: string; zip: string; email: string } {
  if (!input.legalName.trim()) return { ok: false, error: "Organization name is required." };
  const email = input.email?.trim().toLowerCase() ?? "";
  if (email && !EMAIL.test(email)) return { ok: false, error: "Enter a valid email, or leave it blank." };
  const zip = input.zip?.trim() ?? "";
  if (zip && !/^\d{5}$/.test(zip)) return { ok: false, error: "ZIP must be 5 digits, or left blank." };
  const state = (input.state ?? "").trim().toUpperCase();
  if (state && !/^[A-Z]{2}$/.test(state)) return { ok: false, error: "State must be a 2-letter abbreviation." };
  return { ok: true, city: input.city?.trim() ?? "", state, zip, email };
}

export function buildVendor(input: DirectoryInput, existingIds: string[], id?: string, createdAt = new Date().toISOString()): { ok: true; org: VendorOrg } | { ok: false; error: string } {
  const common = shared(input);
  if (!common.ok) return common;
  if (!input.vendorType) return { ok: false, error: "Choose a vendor type." };
  const org: VendorOrg = {
    id: id ?? directoryId("vendor", input.legalName, existingIds),
    legalName: input.legalName.trim(),
    vendorType: input.vendorType,
    stateVendorId: input.stateVendorId?.trim() || undefined,
    hqCity: common.city,
    hqState: common.state,
    hqZip: common.zip,
    status: input.vendorStatus ?? "prospect",
    createdAt,
    primaryContact: input.contact?.trim() || undefined,
    phone: input.phone?.trim() || undefined,
    email: common.email || undefined,
    website: input.website?.trim() || undefined,
    street: input.street?.trim() || undefined,
    notes: input.notes?.trim() || undefined,
    serviceCategories: input.serviceCategories?.trim() || undefined,
    rateNotes: input.rateNotes?.trim() || undefined,
  };
  return { ok: true, org };
}

export function buildBusiness(input: DirectoryInput, existingIds: string[], id?: string, createdAt = new Date().toISOString()): { ok: true; org: BusinessOrg } | { ok: false; error: string } {
  const common = shared(input);
  if (!common.ok) return common;
  const org: BusinessOrg = {
    id: id ?? directoryId("org", input.legalName, existingIds),
    legalName: input.legalName.trim(),
    industry: input.industry?.trim() || "Not specified",
    size: input.size ?? "1-9",
    hqCity: common.city,
    hqState: common.state,
    hqZip: common.zip,
    primaryContact: input.contact?.trim() || undefined,
    status: input.businessStatus ?? "prospect",
    createdAt,
    phone: input.phone?.trim() || undefined,
    email: common.email || undefined,
    website: input.website?.trim() || undefined,
    street: input.street?.trim() || undefined,
    notes: input.notes?.trim() || undefined,
    contractInfo: input.contractInfo?.trim() || undefined,
  };
  return { ok: true, org };
}

export function buildPartner(input: DirectoryInput, existingIds: string[], id?: string, createdAt = new Date().toISOString()): { ok: true; org: PartnerOrg } | { ok: false; error: string } {
  const common = shared(input);
  if (!common.ok) return common;
  if (!input.partnerOrgType) return { ok: false, error: "Choose a partner type." };
  const org: PartnerOrg = {
    id: id ?? directoryId("partner", input.legalName, existingIds),
    legalName: input.legalName.trim(),
    partnerOrgType: input.partnerOrgType,
    primaryContact: input.contact?.trim() || undefined,
    industry: input.industry?.trim() || undefined,
    hqCity: common.city,
    hqState: common.state,
    hqZip: common.zip,
    participatesInCustomizedEmployment: input.customizedEmployment === true,
    participatesInSupportedEmployment: input.supportedEmployment === true,
    createdAt,
    phone: input.phone?.trim() || undefined,
    email: common.email || undefined,
    website: input.website?.trim() || undefined,
    street: input.street?.trim() || undefined,
    notes: input.notes?.trim() || undefined,
    hiringNeeds: input.hiringNeeds?.trim() || undefined,
    status: input.partnerStatus ?? "prospect",
  };
  return { ok: true, org };
}

export function saveVendorEntry(input: DirectoryInput, id?: string): DirectoryResult {
  const current = id ? getVendorOrg(id) : null;
  if (id && !current) return { ok: false, error: "Vendor not found." };
  const built = buildVendor(input, Object.keys(loadVendorOrgs()), id, current?.createdAt);
  if (!built.ok) return built;
  const map = loadVendorOrgs();
  map[built.org.id] = built.org;
  saveVendorOrgs(map);
  return { ok: true, id: built.org.id, emailSent: false };
}

export function saveBusinessEntry(input: DirectoryInput, id?: string): DirectoryResult {
  const current = id ? getBusinessOrg(id) : null;
  if (id && !current) return { ok: false, error: "Business client not found." };
  const built = buildBusiness(input, Object.keys(loadBusinessOrgs()), id, current?.createdAt);
  if (!built.ok) return built;
  const map = loadBusinessOrgs();
  map[built.org.id] = built.org;
  saveBusinessOrgs(map);
  return { ok: true, id: built.org.id, emailSent: false };
}

export function savePartnerEntry(input: DirectoryInput, postedByEmail: string, id?: string): DirectoryResult {
  const current = id ? getPartnerOrg(id) : null;
  if (id && !current) return { ok: false, error: "Employment partner not found." };
  const built = buildPartner(input, Object.keys(loadPartnerOrgs()), id, current?.createdAt);
  if (!built.ok) return built;
  const map = loadPartnerOrgs();
  map[built.org.id] = built.org;
  savePartnerOrgs(map);
  const openingId = `${built.org.id}-directory-opening`;
  const rest = loadOpportunities().filter((item) => item.id !== openingId);
  const title = input.openingTitle?.trim() ?? "";
  if (title) {
    const opening: Opportunity = {
      id: openingId,
      partnerOrgId: built.org.id,
      partnerOrgName: built.org.legalName,
      postedByEmail,
      title,
      kind: built.org.participatesInCustomizedEmployment ? "customized-employment" : "competitive-job",
      description: input.hiringNeeds?.trim() || title,
      hoursPerWeek: 0,
      wage: input.openingWage?.trim() || undefined,
      location: [built.org.hqCity, built.org.hqState, built.org.hqZip].filter(Boolean).join(", "),
      willingToCarveRole: built.org.participatesInCustomizedEmployment,
      willingToAdjustSchedule: false,
      accommodationsAvailable: [],
      status: "open",
      createdAt: new Date().toISOString(),
    };
    saveOpportunities([opening, ...rest]);
  } else {
    saveOpportunities(rest);
  }
  return { ok: true, id: built.org.id, emailSent: false };
}
