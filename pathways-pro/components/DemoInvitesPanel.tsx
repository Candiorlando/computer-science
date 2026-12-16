"use client";

import { useEffect, useState } from "react";
import { Copy, Link2, Mail } from "lucide-react";
import {
  DEMO_ACCESS_DAYS_DEFAULT,
  DEMO_ACCESS_LEVELS,
  DEMO_TENANT_TYPES,
  demoClaimPath,
  type DemoAccessRole,
  type DemoInviteListItem,
  type DemoTenantType,
} from "@/lib/demo-invites";

type Issued = { claimUrl: string; draft: string };

export default function DemoInvitesPanel() {
  const [organizationName, setOrganizationName] = useState("");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [tenantType, setTenantType] = useState<DemoTenantType>("vocational-expert");
  const [accessRole, setAccessRole] = useState<DemoAccessRole>("TENANT_ADMIN");
  const [accessDays, setAccessDays] = useState(DEMO_ACCESS_DAYS_DEFAULT);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [issued, setIssued] = useState<Issued | null>(null);
  const [copied, setCopied] = useState<"link" | "message" | "">("");
  const [invites, setInvites] = useState<DemoInviteListItem[]>([]);
  const [listError, setListError] = useState("");

  async function load() {
    const response = await fetch("/api/demo-invites");
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      setListError(body.error ?? "Demo invites could not be loaded.");
      return;
    }
    setListError("");
    setInvites(body.invites ?? []);
  }

  useEffect(() => {
    void load();
  }, []);

  async function createInvite(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setIssued(null);
    const response = await fetch("/api/demo-invites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        organizationName,
        contactName,
        email,
        tenantType,
        accessRole,
        accessDays,
      }),
    });
    const body = await response.json().catch(() => ({}));
    setBusy(false);
    if (!response.ok) {
      setError(body.error ?? "Could not create the demo invite.");
      return;
    }
    const claimUrl = `${window.location.origin}${demoClaimPath(body.token)}`;
    const draft = String(body.draft ?? "").split(body.claimUrl).join(claimUrl);
    setIssued({ claimUrl, draft });
    await load();
  }

  async function copy(value: string, which: "link" | "message") {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(which);
    } catch {
      setCopied("");
    }
  }

  async function act(id: string, action: "revoke" | "extend") {
    if (action === "revoke" && !window.confirm("Revoke this demo invite?")) return;
    const response = await fetch(`/api/demo-invites/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      setListError(body.error ?? "That demo invite could not be updated.");
      return;
    }
    setListError("");
    setInvites(body.invites ?? []);
  }

  return (
    <section className="bg-white border border-ink/10 rounded-2xl overflow-hidden">
      <div className="px-5 py-4 border-b border-ink/10 bg-ink/[0.015]">
        <p className="text-[11px] uppercase tracking-[0.16em] text-ink/45 font-bold">Invite only</p>
        <h2 className="font-bold text-ink">Demo invites</h2>
        <p className="text-sm text-ink/60 mt-1">
          Create a time-limited demo for one organization. Nothing is emailed. Copy the claim link and send it yourself.
          The link works once, and only for the invited email address. Sign out and sign in again if the list says master administrator access is required.
        </p>
      </div>
      <form onSubmit={createInvite} className="p-5 grid lg:grid-cols-2 gap-4">
        <Field label="Organization name">
          <input value={organizationName} onChange={(event) => setOrganizationName(event.target.value)} className="form-field" required />
        </Field>
        <Field label="Contact name">
          <input value={contactName} onChange={(event) => setContactName(event.target.value)} className="form-field" required />
        </Field>
        <Field label="Contact email">
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="form-field" required />
        </Field>
        <Field label="Tenant type">
          <select value={tenantType} onChange={(event) => setTenantType(event.target.value as DemoTenantType)} className="form-field">
            {DEMO_TENANT_TYPES.map((type) => (
              <option key={type.value} value={type.value}>{type.label}</option>
            ))}
          </select>
        </Field>
        <Field label="Access level">
          <select value={accessRole} onChange={(event) => setAccessRole(event.target.value as DemoAccessRole)} className="form-field">
            {DEMO_ACCESS_LEVELS.map((role) => (
              <option key={role.value} value={role.value}>{role.label}</option>
            ))}
          </select>
        </Field>
        <Field label="Access length (days)">
          <input
            type="number"
            min={1}
            max={90}
            value={accessDays}
            onChange={(event) => setAccessDays(Math.max(1, Number(event.target.value) || DEMO_ACCESS_DAYS_DEFAULT))}
            className="form-field"
          />
        </Field>
        <div className="lg:col-span-2 space-y-3">
          {error && <p className="text-sm text-red-700">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-2 bg-accent text-white px-4 py-3 rounded-lg text-sm font-semibold hover:bg-accent-light transition disabled:opacity-60"
          >
            <Mail className="w-4 h-4" />
            {busy ? "Creating demo invite…" : "Create demo invite"}
          </button>
        </div>
        {issued && (
          <div className="lg:col-span-2 space-y-3 border border-ink/10 rounded-xl p-4 bg-cream/40">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs uppercase tracking-wider text-ink/50 flex items-center gap-2">
                <Link2 className="w-3.5 h-3.5" /> Claim link
              </p>
              <button type="button" onClick={() => copy(issued.claimUrl, "link")} className="inline-flex items-center gap-1 text-sm text-accent font-semibold">
                <Copy className="w-3.5 h-3.5" /> {copied === "link" ? "Copied" : "Copy link"}
              </button>
            </div>
            <textarea readOnly value={issued.claimUrl} className="w-full text-xs border border-ink/15 rounded-md p-2 min-h-[64px]" />
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs uppercase tracking-wider text-ink/50">Draft message</p>
              <button type="button" onClick={() => copy(issued.draft, "message")} className="inline-flex items-center gap-1 text-sm text-accent font-semibold">
                <Copy className="w-3.5 h-3.5" /> {copied === "message" ? "Copied" : "Copy message"}
              </button>
            </div>
            <textarea readOnly value={issued.draft} className="w-full text-xs border border-ink/15 rounded-md p-2 min-h-[160px]" />
          </div>
        )}
      </form>
      <div className="border-t border-ink/10">
        <div className="px-5 py-3">
          <h3 className="font-semibold text-sm text-ink">Invites and demo accounts</h3>
        </div>
        {listError && <p className="px-5 pb-3 text-sm text-red-700">{listError}</p>}
        <ul className="divide-y divide-ink/10">
          {invites.length === 0 && <li className="px-5 py-4 text-sm text-ink/55">No demo invites yet.</li>}
          {invites.map((invite) => (
            <li key={invite.id} className="px-5 py-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-sm text-ink">{invite.organizationName}</p>
                <p className="text-xs text-ink/60">
                  {invite.contactName} · {invite.email}
                </p>
                <p className="text-xs text-ink/55 mt-1">
                  {invite.tenantTypeLabel} · {invite.accessRoleLabel} · {statusLabel(invite)}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => act(invite.id, "extend")}
                  disabled={invite.displayStatus === "revoked"}
                  className="text-sm border border-accent text-accent px-3 py-1.5 rounded-md disabled:opacity-40"
                >
                  Extend by 10 days
                </button>
                <button
                  type="button"
                  onClick={() => act(invite.id, "revoke")}
                  disabled={invite.displayStatus === "revoked"}
                  className="text-sm border border-red-300 text-red-700 px-3 py-1.5 rounded-md disabled:opacity-40"
                >
                  Revoke
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function statusLabel(invite: DemoInviteListItem): string {
  if (invite.displayStatus === "active") {
    const days = invite.daysLeft ?? 0;
    return `Active · ${days} day${days === 1 ? "" : "s"} left`;
  }
  if (invite.displayStatus === "pending") return "Pending";
  if (invite.displayStatus === "expired") return "Expired";
  return "Revoked";
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="space-y-1.5 block">
      <span className="text-xs font-bold uppercase tracking-wider text-ink/50">{label}</span>
      {children}
    </label>
  );
}
