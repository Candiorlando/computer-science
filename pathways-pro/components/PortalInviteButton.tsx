"use client";

import { useState } from "react";
import type { CounselorUser } from "@/lib/users";
import {
  claimPath,
  invitesForRecord,
  rememberPortalInvite,
  type PortalInviteRecord,
  type PortalKind,
} from "@/lib/portal-invites";

export function PortalInviteButton({
  counselor,
  kind,
  recordId,
  orgName,
  email,
  contactName,
}: {
  counselor: CounselorUser;
  kind: PortalKind;
  recordId: string;
  orgName: string;
  email?: string;
  contactName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [address, setAddress] = useState(email ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [issued, setIssued] = useState<{ claimUrl: string; draft: string; invite: PortalInviteRecord } | null>(null);
  const [pending] = useState(() => invitesForRecord(kind, recordId));

  if (counselor.role !== "counselor") return null;

  async function issue() {
    setBusy(true);
    setError("");
    const response = await fetch("/api/portal-invites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind,
        recordId,
        orgName,
        contactName,
        email: address,
        counselorName: counselor.name,
        counselorEmail: counselor.email,
      }),
    });
    const body = await response.json().catch(() => ({}));
    setBusy(false);
    if (!response.ok) {
      setError(body.error ?? "Could not create the invitation.");
      return;
    }
    const claimUrl = `${window.location.origin}${claimPath(body.token)}`;
    const draft = String(body.draft ?? "").replace(body.claimUrl, claimUrl);
    rememberPortalInvite(body.invite);
    setIssued({ claimUrl, draft, invite: body.invite });
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="text-sm border border-accent text-accent px-3 py-1.5 rounded-md hover:bg-accent/5"
      >
        Invite to portal
      </button>
      {pending.some((row) => row.status === "pending") && !issued && (
        <p className="text-xs text-ink/60">A portal invitation is pending for this record.</p>
      )}
      {open && (
        <div className="border border-ink/15 bg-cream rounded-lg p-4 space-y-3 max-w-xl">
          <p className="text-sm text-ink/75">
            Portal access is by invitation from your counselor. This creates a pending invite and a draft for you to send. Nothing is emailed automatically.
          </p>
          <label className="block text-xs font-semibold text-ink/70">
            Portal email
            <input
              type="email"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              className="mt-1 w-full border border-ink/20 rounded-md px-3 py-2 text-sm"
            />
          </label>
          {error && <p className="text-sm text-red-700">{error}</p>}
          <button
            type="button"
            onClick={issue}
            disabled={busy}
            className="bg-accent text-white text-sm font-semibold px-3 py-2 rounded-md disabled:opacity-60"
          >
            {busy ? "Creating invite…" : "Create invite link"}
          </button>
          {issued && (
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-wider text-ink/50">Claim link</p>
              <textarea readOnly value={issued.claimUrl} className="w-full text-xs border border-ink/15 rounded-md p-2 min-h-[64px]" />
              <p className="text-xs uppercase tracking-wider text-ink/50">Draft message</p>
              <textarea readOnly value={issued.draft} className="w-full text-xs border border-ink/15 rounded-md p-2 min-h-[140px]" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
