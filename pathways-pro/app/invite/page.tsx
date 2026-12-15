"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveSession } from "@/lib/session";

export default function InvitePage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const token = new URLSearchParams(window.location.search).get("token") ?? "";
    setBusy(true);
    setError("");
    const response = await fetch("/api/auth/invite", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password }),
    });
    const body = await response.json().catch(() => ({}));
    setBusy(false);
    if (!response.ok) {
      setError(body.error || "This invite link is not valid.");
      return;
    }
    saveSession(body.user);
    router.push("/caseload");
  }

  return (
    <form onSubmit={submit} className="max-w-md mx-auto space-y-4 py-10">
      <h1 className="text-3xl font-semibold">Set your demo password</h1>
      <p className="text-sm text-ink/70">This link works once. Choose a password of at least 10 characters. It is not included in the email.</p>
      <label className="block text-sm">
        <span className="block text-xs uppercase tracking-wider text-ink/55 mb-1">New password</span>
        <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={10} required className="w-full border border-ink/15 rounded-md px-3 py-2" />
      </label>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <button type="submit" disabled={busy} className="bg-emerald-700 text-white font-semibold px-4 py-2 rounded-md">
        {busy ? "Signing in…" : "Save password and sign in"}
      </button>
    </form>
  );
}
