"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, KeyRound, Lock } from "lucide-react";
import {
  markPortalInviteClaimed,
  openPortalAccount,
  PORTAL_INVITE_NOTE,
  portalRoleLabel,
  type PortalInviteRecord,
} from "@/lib/portal-invites";
import { saveSession } from "@/lib/session";
import { getAllBusinessUsers, getAllPartnerUsers, getAllVendorUsers } from "@/lib/users";

export default function ClaimAccountPage() {
  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-10">
      <Suspense fallback={<p className="text-sm text-ink/60">Checking invitation…</p>}>
        <ClaimAccountForm />
      </Suspense>
    </div>
  );
}

function ClaimAccountForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [invite, setInvite] = useState<PortalInviteRecord | null>(null);
  const [lookupError, setLookupError] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    (async () => {
      const response = await fetch("/api/portal-invites/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const body = await response.json().catch(() => ({}));
      if (cancelled) return;
      if (!response.ok) {
        setLookupError(body.error ?? "This invitation is not valid.");
        return;
      }
      setInvite(body.invite);
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (!token) {
    return (
      <div className="w-full max-w-md space-y-4 text-center">
        <h1 className="text-2xl font-semibold">Portal invitation</h1>
        <p className="text-sm text-ink/70">{PORTAL_INVITE_NOTE}</p>
        <Link href="/" className="text-sm text-accent underline">Back to home</Link>
      </div>
    );
  }

  if (lookupError) {
    return (
      <div className="w-full max-w-md space-y-4 text-center">
        <h1 className="text-2xl font-semibold">Invitation unavailable</h1>
        <p className="text-sm text-ink/70">{lookupError}</p>
      </div>
    );
  }

  if (!invite) {
    return <p className="text-sm text-ink/60">Checking invitation…</p>;
  }

  if (done) {
    return (
      <div className="w-full max-w-md text-center space-y-4">
        <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
        <h1 className="text-2xl font-semibold">Portal access is ready</h1>
        <p className="text-sm text-ink/70">You can sign in with {invite.email}.</p>
        <button type="button" onClick={() => router.push("/login")} className="bg-accent text-white text-sm font-semibold px-4 py-2 rounded-md">
          Go to sign in
        </button>
      </div>
    );
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!invite) return;
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    const result = openPortalAccount(invite, password);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    markPortalInviteClaimed(invite.id);
    const user =
      invite.kind === "business"
        ? getAllBusinessUsers()[invite.email]
        : invite.kind === "vendor"
          ? getAllVendorUsers()[invite.email]
          : getAllPartnerUsers()[invite.email];
    if (user) saveSession({ ...user, password: "" });
    setDone(true);
  }

  return (
    <div className="w-full max-w-md space-y-6">
      <div className="text-center space-y-2">
        <KeyRound className="w-7 h-7 text-accent mx-auto" />
        <h1 className="text-2xl font-semibold">Accept portal invitation</h1>
        <p className="text-sm text-ink/60">{PORTAL_INVITE_NOTE}</p>
      </div>
      <div className="bg-white border border-ink/15 rounded-xl p-6 space-y-5">
        <dl className="grid grid-cols-2 gap-y-1.5 text-sm">
          <dt className="text-ink/50">Organization</dt>
          <dd className="font-medium">{invite.orgName}</dd>
          <dt className="text-ink/50">Role</dt>
          <dd className="font-medium capitalize">{portalRoleLabel(invite.kind)}</dd>
          <dt className="text-ink/50">Email</dt>
          <dd className="font-medium">{invite.email}</dd>
          <dt className="text-ink/50">Invited by</dt>
          <dd className="font-medium">{invite.counselorName}</dd>
        </dl>
        {error && <p className="text-sm text-red-700">{error}</p>}
        <form onSubmit={submit} className="space-y-4">
          <label className="block text-sm">
            Create password
            <div className="relative mt-1">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink/40" />
              <input type="password" required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} className="w-full pl-10 pr-3 py-2.5 border border-ink/15 rounded-md text-sm" />
            </div>
          </label>
          <label className="block text-sm">
            Confirm password
            <input type="password" required value={confirm} onChange={(event) => setConfirm(event.target.value)} className="mt-1 w-full px-3 py-2.5 border border-ink/15 rounded-md text-sm" />
          </label>
          <button type="submit" className="w-full bg-accent text-white font-semibold py-3 rounded-md text-sm">
            Create portal access
          </button>
        </form>
      </div>
    </div>
  );
}
