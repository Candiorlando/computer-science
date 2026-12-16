"use client";

import { useEffect, useState } from "react";
import { demoTenantLabel } from "@/lib/demo-invites";

type Sample = { displayName: string; caseNumber: string; summary: string };

export default function DemoSampleCases() {
  const [samples, setSamples] = useState<Sample[] | null>(null);
  const [organizationName, setOrganizationName] = useState("");
  const [tenantType, setTenantType] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const response = await fetch("/api/demo-workspace");
      const body = await response.json().catch(() => ({}));
      if (cancelled) return;
      if (!response.ok) {
        setError(body.error ?? "Sample cases are unavailable.");
        return;
      }
      setOrganizationName(body.organizationName ?? "");
      setTenantType(body.tenantType ?? "");
      setSamples(body.samples ?? []);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return <p className="text-sm text-red-700">{error}</p>;
  }
  if (!samples) return <p className="text-sm text-ink/55">Loading sample cases…</p>;

  return (
    <section className="bg-white border border-ink/10 rounded-2xl p-5 space-y-3">
      <p className="text-xs uppercase tracking-widest text-ink/45 font-bold">
        {demoTenantLabel(tenantType)} · sample data
      </p>
      <h2 className="text-xl font-semibold text-ink">{organizationName}</h2>
      <p className="text-sm text-ink/65">
        These records are fictional sample data for this demo tenant. They are not real people or cases.
      </p>
      <ul className="divide-y divide-ink/10 border border-ink/10 rounded-xl">
        {samples.map((sample) => (
          <li key={sample.caseNumber} className="p-4">
            <p className="font-semibold text-sm">{sample.displayName}</p>
            <p className="text-xs text-ink/50">{sample.caseNumber}</p>
            <p className="text-sm text-ink/70 mt-1">{sample.summary}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
