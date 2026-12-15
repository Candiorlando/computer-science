"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  saveBusinessEntry,
  savePartnerEntry,
  saveVendorEntry,
  type DirectoryInput,
  type DirectoryKind,
} from "@/lib/directory-entries";
import type { PartnerOrgType, VendorType } from "@/lib/users";
import type { BusinessOrg, VendorOrg } from "@/lib/business-portal";

const inputClass = "w-full bg-white border border-ink/15 rounded-md px-3 py-2 text-sm";

const VENDOR_TYPES: { value: VendorType; label: string }[] = [
  { value: "crp", label: "Community rehabilitation provider" },
  { value: "forensic", label: "Forensic" },
  { value: "ergonomic", label: "Ergonomic / assistive technology" },
  { value: "legal-consult", label: "Legal consult" },
  { value: "training", label: "Training" },
];

const PARTNER_TYPES: { value: PartnerOrgType; label: string }[] = [
  { value: "small-employer", label: "Small employer" },
  { value: "corporate-hr", label: "Corporate HR" },
  { value: "nonprofit", label: "Nonprofit" },
  { value: "community-org", label: "Community organization" },
  { value: "school-district", label: "School district" },
  { value: "government", label: "Government" },
  { value: "social-enterprise", label: "Social enterprise" },
];

export function DirectoryEntryForm({
  kind,
  counselorEmail,
  recordId,
  initial,
}: {
  kind: DirectoryKind;
  counselorEmail: string;
  recordId?: string;
  initial?: DirectoryInput;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [legalName, setLegalName] = useState(initial?.legalName ?? "");
  const [contact, setContact] = useState(initial?.contact ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [street, setStreet] = useState(initial?.street ?? "");
  const [city, setCity] = useState(initial?.city ?? "");
  const [state, setState] = useState(initial?.state ?? "");
  const [zip, setZip] = useState(initial?.zip ?? "");
  const [website, setWebsite] = useState(initial?.website ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [vendorType, setVendorType] = useState<VendorType>(initial?.vendorType ?? "crp");
  const [stateVendorId, setStateVendorId] = useState(initial?.stateVendorId ?? "");
  const [serviceCategories, setServiceCategories] = useState(initial?.serviceCategories ?? "");
  const [rateNotes, setRateNotes] = useState(initial?.rateNotes ?? "");
  const [vendorStatus, setVendorStatus] = useState<VendorOrg["status"]>(initial?.vendorStatus ?? "prospect");
  const [industry, setIndustry] = useState(initial?.industry ?? "");
  const [size, setSize] = useState<BusinessOrg["size"]>(initial?.size ?? "1-9");
  const [businessStatus, setBusinessStatus] = useState<BusinessOrg["status"]>(initial?.businessStatus ?? "prospect");
  const [contractInfo, setContractInfo] = useState(initial?.contractInfo ?? "");
  const [partnerOrgType, setPartnerOrgType] = useState<PartnerOrgType>(initial?.partnerOrgType ?? "small-employer");
  const [partnerStatus, setPartnerStatus] = useState<"prospect" | "active" | "paused">(initial?.partnerStatus ?? "prospect");
  const [customizedEmployment, setCustomizedEmployment] = useState(initial?.customizedEmployment === true);
  const [supportedEmployment, setSupportedEmployment] = useState(initial?.supportedEmployment === true);
  const [hiringNeeds, setHiringNeeds] = useState(initial?.hiringNeeds ?? "");
  const [openingTitle, setOpeningTitle] = useState(initial?.openingTitle ?? "");
  const [openingWage, setOpeningWage] = useState(initial?.openingWage ?? "");

  function submit(event: FormEvent) {
    event.preventDefault();
    const input: DirectoryInput = {
      legalName,
      contact,
      email,
      phone,
      street,
      city,
      state,
      zip,
      website,
      notes,
      vendorType,
      stateVendorId,
      serviceCategories,
      rateNotes,
      vendorStatus,
      industry,
      size,
      businessStatus,
      contractInfo,
      partnerOrgType,
      partnerStatus,
      customizedEmployment,
      supportedEmployment,
      hiringNeeds,
      openingTitle,
      openingWage,
    };
    const result = kind === "vendor"
      ? saveVendorEntry(input, recordId)
      : kind === "business"
        ? saveBusinessEntry(input, recordId)
        : savePartnerEntry(input, counselorEmail, recordId);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const path = kind === "vendor"
      ? `/dashboard/vendors/${result.id}`
      : kind === "business"
        ? `/dashboard/business/${result.id}`
        : `/dashboard/partners/${result.id}`;
    router.push(path);
  }

  const title = kind === "vendor" ? "vendor" : kind === "business" ? "business client" : "employment partner";

  return (
    <form onSubmit={submit} className="space-y-5 max-w-3xl">
      <p className="text-sm text-ink/65">Saving adds this {title} to the directory. No email is sent.</p>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Organization name" value={legalName} onChange={setLegalName} required />
        <Field label="Contact person" value={contact} onChange={setContact} />
        <Field label="Email" value={email} onChange={setEmail} type="email" />
        <Field label="Phone" value={phone} onChange={setPhone} />
        <Field label="Street" value={street} onChange={setStreet} />
        <Field label="City" value={city} onChange={setCity} />
        <Field label="State" value={state} onChange={(value) => setState(value.toUpperCase().slice(0, 2))} />
        <Field label="ZIP" value={zip} onChange={setZip} />
        <Field label="Website" value={website} onChange={setWebsite} />
        {kind === "vendor" && (
          <>
            <Select label="Vendor type" value={vendorType} onChange={(value) => setVendorType(value as VendorType)} options={VENDOR_TYPES} />
            <Select label="Status" value={vendorStatus} onChange={(value) => setVendorStatus(value as VendorOrg["status"])} options={[
              { value: "prospect", label: "Prospect" },
              { value: "onboarding", label: "Onboarding" },
              { value: "approved", label: "Approved" },
              { value: "suspended", label: "Suspended" },
            ]} />
            <Field label="State vendor id" value={stateVendorId} onChange={setStateVendorId} />
            <Field label="Service categories" value={serviceCategories} onChange={setServiceCategories} />
            <label className="block text-sm sm:col-span-2">
              <span className="block text-xs uppercase tracking-wider text-ink/55 mb-1">Rates</span>
              <textarea value={rateNotes} onChange={(e) => setRateNotes(e.target.value)} rows={2} placeholder="Leave blank unless you have a rate to record" className={inputClass} />
            </label>
          </>
        )}
        {kind === "business" && (
          <>
            <Field label="Industry" value={industry} onChange={setIndustry} />
            <Select label="Size" value={size} onChange={(value) => setSize(value as BusinessOrg["size"])} options={[
              { value: "1-9", label: "1–9" },
              { value: "10-49", label: "10–49" },
              { value: "50-249", label: "50–249" },
              { value: "250+", label: "250+" },
            ]} />
            <Select label="Status" value={businessStatus} onChange={(value) => setBusinessStatus(value as BusinessOrg["status"])} options={[
              { value: "prospect", label: "Prospect" },
              { value: "onboarding", label: "Onboarding" },
              { value: "active", label: "Active" },
              { value: "suspended", label: "Suspended" },
            ]} />
            <label className="block text-sm sm:col-span-2">
              <span className="block text-xs uppercase tracking-wider text-ink/55 mb-1">Contract info</span>
              <textarea value={contractInfo} onChange={(e) => setContractInfo(e.target.value)} rows={2} className={inputClass} />
            </label>
          </>
        )}
        {kind === "partner" && (
          <>
            <Select label="Partner type" value={partnerOrgType} onChange={(value) => setPartnerOrgType(value as PartnerOrgType)} options={PARTNER_TYPES} />
            <Field label="Industry" value={industry} onChange={setIndustry} />
            <Select label="Status" value={partnerStatus} onChange={(value) => setPartnerStatus(value as "prospect" | "active" | "paused")} options={[
              { value: "prospect", label: "Prospect" },
              { value: "active", label: "Active" },
              { value: "paused", label: "Paused" },
            ]} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={supportedEmployment} onChange={(e) => setSupportedEmployment(e.target.checked)} />
              Supported employment
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={customizedEmployment} onChange={(e) => setCustomizedEmployment(e.target.checked)} />
              Customized employment
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className="block text-xs uppercase tracking-wider text-ink/55 mb-1">Hiring needs</span>
              <textarea value={hiringNeeds} onChange={(e) => setHiringNeeds(e.target.value)} rows={2} className={inputClass} />
            </label>
            <Field label="Opening title" value={openingTitle} onChange={setOpeningTitle} />
            <Field label="Opening wage" value={openingWage} onChange={setOpeningWage} />
          </>
        )}
        <label className="block text-sm sm:col-span-2">
          <span className="block text-xs uppercase tracking-wider text-ink/55 mb-1">Notes</span>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className={inputClass} />
        </label>
      </div>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <button type="submit" className="grad-tealblue text-white font-semibold px-4 py-2 rounded-md text-sm">
        {recordId ? "Save changes" : `Add ${title}`}
      </button>
    </form>
  );
}

function Field({ label, value, onChange, type = "text", required = false }: { label: string; value: string; onChange: (value: string) => void; type?: string; required?: boolean }) {
  return (
    <label className="block text-sm">
      <span className="block text-xs uppercase tracking-wider text-ink/55 mb-1">{label}</span>
      <input required={required} type={type} value={value} onChange={(e) => onChange(e.target.value)} className={inputClass} />
    </label>
  );
}

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[] }) {
  return (
    <label className="block text-sm">
      <span className="block text-xs uppercase tracking-wider text-ink/55 mb-1">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={inputClass}>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  );
}
