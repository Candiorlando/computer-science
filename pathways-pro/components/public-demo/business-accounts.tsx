"use client";

import { DEMO_ACCESS_ENABLED } from "@/lib/demo-access";

function DemoChip({ label, email }: { label: string; email: string }) {
  return (
    <div className="border border-ink/15 bg-cream rounded-md p-3">
      <div className="text-xs uppercase tracking-wider text-ink/50 mb-1">{label}</div>
      <div className="text-xs">
        Email <code className="bg-ink/5 px-1 rounded">{email}</code>
      </div>
      <div className="text-xs mt-1 text-ink/60">
        Sign in with the demo launcher. The password is not shown here.
      </div>
    </div>
  );
}

// Shown on /business only when DEMO_ACCESS_ENABLED is true.
export function BusinessDemoAccounts() {
  if (!DEMO_ACCESS_ENABLED) return null;
  return (
    <>
      <p className="text-ink/75">
        Two demo accounts ship populated with one warehouse employer, one
        workers&apos; comp carrier, two vendor orgs, three active placements,
        and one issued forensic deliverable — so you can click through every
        workflow without seeding your own data.
      </p>
      <div className="grid grid-cols-1 gap-3 text-sm pt-2">
        <DemoChip label="Business client (HR / Risk / Adjuster)" email="aisha.hassan@acmelogistics.com" />
        <DemoChip label="Vendor (Job coach or Forensic expert)" email="damon.r@vocconnections.org" />
        <DemoChip label="Counselor (sees Business View)" email="candace.metcalf@pathwayspro.app" />
      </div>
    </>
  );
}
