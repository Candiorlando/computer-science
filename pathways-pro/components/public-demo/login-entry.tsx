"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Building2, ChevronDown, Monitor, Play } from "lucide-react";
import { safeNext, signInDemo } from "@/lib/client-auth";
import { saveMode, saveSession } from "@/lib/session";
import { DEMO_PERSONAS, dashboardRoute } from "@/lib/rbac";

// Rendered only when DEMO_ACCESS_ENABLED is true. While that flag is false,
// next.config points the login page at login-entry.locked.tsx instead.
export function LoginDemoEntry() {
  return (
    <>
      <DemoModeCard />
      <Link
        href="/onboarding?mode=demo"
        className="group block bg-white border border-accent/20 rounded-xl p-5 hover:border-accent/50 hover:shadow-sm transition"
      >
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-accent/10 text-accent grid place-items-center flex-shrink-0">
            <Building2 className="w-4 h-4" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-bold text-ink group-hover:text-accent transition">
              Demo sign-up for a new entity
            </p>
            <p className="text-xs text-ink/60 leading-relaxed">
              Preview the profile questions for agencies, rehabilitation providers,
              businesses, vendors, employment partners, or vocational clients.
              No production account is created.
            </p>
          </div>
        </div>
      </Link>
    </>
  );
}

function DemoModeCard() {
  const router = useRouter();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const persona = DEMO_PERSONAS[selectedIndex];

  async function handleLaunch() {
    setError("");
    setLoading(true);
    const user = await signInDemo(persona.email);
    if (!user) {
      setLoading(false);
      setError("Demo account could not be loaded. Please try again.");
      return;
    }
    saveSession(user);
    if (user.role === "counselor" || user.role === "client") saveMode(user.role);
    const next = safeNext(new URLSearchParams(window.location.search).get("next"));
    router.push(next ?? dashboardRoute(user));
  }

  return (
    <div className="bg-white border-2 border-fresh/30 rounded-xl shadow-sm overflow-hidden">
      <div className="bg-fresh/10 px-5 py-3.5 border-b border-fresh/20 flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-fresh/20 grid place-items-center">
          <Monitor className="w-4 h-4 text-fresh-dark" />
        </div>
        <div>
          <h3 className="font-bold text-sm text-ink">Try Demo</h3>
          <p className="text-xs text-ink/55">Explore the platform as any user type</p>
        </div>
      </div>
      <div className="p-5 space-y-4">
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 rounded-md">
            {error}
          </div>
        )}
        <div className="space-y-1.5">
          <label htmlFor="demo-role" className="text-xs font-semibold text-ink/70 uppercase tracking-wider">
            Select a Role
          </label>
          <div className="relative">
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink/40 pointer-events-none" />
            <select
              id="demo-role"
              value={selectedIndex}
              onChange={(e) => setSelectedIndex(Number(e.target.value))}
              className="w-full px-4 py-2.5 border border-ink/15 rounded-md text-sm bg-cream/50 focus:outline-none focus:ring-2 focus:ring-fresh/30 focus:border-fresh appearance-none font-medium"
            >
              {DEMO_PERSONAS.map((p, i) => (
                <option key={p.label} value={i}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="bg-cream rounded-lg px-4 py-3 border border-ink/5">
          <p className="text-sm text-ink/70">
            <span className="font-semibold text-ink">{persona.label}:</span> {persona.description}
          </p>
        </div>
        <button
          type="button"
          onClick={handleLaunch}
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 bg-fresh text-white font-semibold py-3 rounded-md hover:bg-fresh-dark transition text-sm disabled:opacity-60 shadow-sm"
        >
          <Play className="w-4 h-4" />
          {loading ? "Loading demo..." : "Launch Demo"}
        </button>
        <p className="text-center text-[11px] text-ink/40">
          No account required. Demo data resets on each session.
        </p>
      </div>
    </div>
  );
}
