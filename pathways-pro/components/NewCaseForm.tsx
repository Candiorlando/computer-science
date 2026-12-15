"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  FORENSIC_SUBTYPE_LABEL,
  createCounselorCase,
  type CaseKind,
  type ForensicSubtype,
} from "@/lib/new-case";
import type { CounselorUser } from "@/lib/users";

const inputClass = "w-full bg-white border border-ink/15 rounded-md px-3 py-2 text-sm";

export function NewCaseForm({ counselor }: { counselor: CounselorUser }) {
  const router = useRouter();
  const [caseKind, setCaseKind] = useState<CaseKind>("vocational-rehabilitation");
  const [forensicSubtype, setForensicSubtype] = useState<ForensicSubtype | "">("");
  const [emailClient, setEmailClient] = useState(false);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [dob, setDob] = useState("");
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("");
  const [county, setCounty] = useState("");
  const [state, setState] = useState("");
  const [zip, setZip] = useState("");
  const [referralSource, setReferralSource] = useState("");
  const [claimNumber, setClaimNumber] = useState("");
  const [referralDate, setReferralDate] = useState("");
  const [onsetDate, setOnsetDate] = useState("");
  const [hearingDate, setHearingDate] = useState("");
  const [dueDate, setDueDate] = useState("");

  function chooseKind(kind: CaseKind) {
    setCaseKind(kind);
    if (kind === "forensic") setEmailClient(false);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const result = createCounselorCase(
      {
        name,
        email,
        phone,
        dob,
        street,
        city,
        county,
        state,
        zip,
        caseKind,
        forensicSubtype,
        referralSource,
        claimNumber,
        referralDate,
        onsetDate,
        hearingDate,
        dueDate,
        emailClient,
      },
      counselor,
    );
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.push(`/case/${result.client.caseId}`);
  }

  return (
    <form onSubmit={submit} className="space-y-6 max-w-3xl">
      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">Case type</legend>
        <div className="flex flex-wrap gap-2">
          <KindButton active={caseKind === "vocational-rehabilitation"} onClick={() => chooseKind("vocational-rehabilitation")}>
            Vocational rehabilitation
          </KindButton>
          <KindButton active={caseKind === "forensic"} onClick={() => chooseKind("forensic")}>
            Forensic
          </KindButton>
        </div>
        {caseKind === "forensic" && (
          <label className="block text-sm">
            <span className="block text-xs uppercase tracking-wider text-ink/55 mb-1">Forensic type</span>
            <select value={forensicSubtype} onChange={(e) => setForensicSubtype(e.target.value as ForensicSubtype | "")} className={inputClass}>
              <option value="">Select</option>
              {Object.entries(FORENSIC_SUBTYPE_LABEL).map(([id, label]) => (
                <option key={id} value={id}>{label}</option>
              ))}
            </select>
          </label>
        )}
      </fieldset>

      <fieldset className="grid sm:grid-cols-2 gap-3">
        <legend className="text-sm font-semibold sm:col-span-2">Client</legend>
        <Field label="Name" value={name} onChange={setName} required />
        <Field label="Date of birth" value={dob} onChange={setDob} type="date" />
        <Field label="Email (optional)" value={email} onChange={setEmail} type="email" />
        <Field label="Phone (optional)" value={phone} onChange={setPhone} />
      </fieldset>

      <fieldset className="grid sm:grid-cols-2 gap-3">
        <legend className="text-sm font-semibold sm:col-span-2">Location for labor-market lookup</legend>
        <Field label="Street" value={street} onChange={setStreet} />
        <Field label="City" value={city} onChange={setCity} />
        <Field label="County" value={county} onChange={setCounty} />
        <Field label="State" value={state} onChange={(value) => setState(value.toUpperCase().slice(0, 2))} />
        <Field label="ZIP" value={zip} onChange={setZip} />
      </fieldset>

      <fieldset className="grid sm:grid-cols-2 gap-3">
        <legend className="text-sm font-semibold sm:col-span-2">Referral and dates</legend>
        <Field label="Referral source / referring attorney or agency" value={referralSource} onChange={setReferralSource} />
        <Field label="Case or claim number" value={claimNumber} onChange={setClaimNumber} />
        <Field label="Referral date" value={referralDate} onChange={setReferralDate} type="date" />
        <Field label="Onset or injury date" value={onsetDate} onChange={setOnsetDate} type="date" />
        <Field label="Hearing date" value={hearingDate} onChange={setHearingDate} type="date" />
        <Field label="Report due date" value={dueDate} onChange={setDueDate} type="date" />
      </fieldset>

      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          className="mt-1"
          checked={emailClient}
          onChange={(e) => setEmailClient(e.target.checked)}
        />
        <span>
          Email the client a portal invite.
          {caseKind === "forensic"
            ? " Forensic cases start with this off. An SSA vocational expert can review the file without contacting the claimant."
            : " Leave this off and no message is sent."}
          {" "}No email is sent unless this box is checked, and an email address is optional when it is off.
        </span>
      </label>

      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <button type="submit" className="grad-tealblue text-white font-semibold px-4 py-2 rounded-md text-sm">
        Create case
      </button>
    </form>
  );
}

function KindButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={`px-3 py-1.5 rounded-md border text-sm ${active ? "bg-ink text-white border-ink" : "border-ink/15"}`}>
      {children}
    </button>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="block text-sm">
      <span className="block text-xs uppercase tracking-wider text-ink/55 mb-1">{label}</span>
      <input required={required} type={type} value={value} onChange={(e) => onChange(e.target.value)} className={inputClass} />
    </label>
  );
}
