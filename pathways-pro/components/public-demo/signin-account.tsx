"use client";

import { useRouter } from "next/navigation";
import { signInDemo } from "@/lib/client-auth";
import { saveMode, saveSession } from "@/lib/session";

// Shown on /signin only when DEMO_ACCESS_ENABLED is true.
export function SignInDemoAccount({ role }: { role: "counselor" | "client" }) {
  const router = useRouter();
  const email =
    role === "counselor"
      ? "demo.counselor@pathwayspro.app"
      : "demo.client@pathwayspro.app";

  async function demoLogin() {
    const user = await signInDemo(email);
    if (!user) return;
    saveSession(user);
    if (user.role === "counselor" || user.role === "client") saveMode(user.role);
    router.push(user.role === "counselor" ? "/case-search" : "/portal");
  }

  return (
    <div className="border-t border-ink/10 pt-4 text-xs text-ink/60 space-y-1">
      <div>
        <strong className="text-ink/80">Demo account:</strong>
      </div>
      <div>
        Email: <code className="bg-ink/5 px-1 rounded">{email}</code>
      </div>
      <button
        type="button"
        onClick={demoLogin}
        className="text-accent hover:underline mt-1 py-2 min-h-[44px]"
      >
        → One-click demo login
      </button>
    </div>
  );
}
