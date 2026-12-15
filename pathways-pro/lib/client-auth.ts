import { DEMO_ACCESS_ENABLED, isPublicDemoAccount } from "@/lib/demo-access";
import { authenticate, type AnyUser, type Role } from "@/lib/users";

export function loginPath(nextPath: string): string {
  const next = nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/case-search";
  return `/login?next=${encodeURIComponent(next)}`;
}

export function safeNext(value: string | null): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/login")) return null;
  return value;
}

function publish(user: AnyUser): AnyUser {
  return { ...user, password: "" };
}

export async function signInWithPassword(email: string, password: string, role?: Role): Promise<AnyUser | null> {
  const key = email.toLowerCase().trim();
  if (!DEMO_ACCESS_ENABLED && isPublicDemoAccount(key)) return null;
  if (role) {
    const local = authenticate(email, password, role);
    if (local) return publish(local);
  } else {
    for (const candidate of ["counselor", "client", "business", "vendor", "partner"] as Role[]) {
      const local = authenticate(email, password, candidate);
      if (local) return publish(local);
    }
  }
  const response = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) return null;
  const body = await response.json();
  return body.user ?? null;
}

export async function signInDemo(email: string): Promise<AnyUser | null> {
  if (!DEMO_ACCESS_ENABLED) return null;
  const response = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ demoEmail: email }),
  });
  if (!response.ok) return null;
  const body = await response.json();
  return body.user ?? null;
}
