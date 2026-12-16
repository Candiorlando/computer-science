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

export type PasswordSignIn =
  | { ok: true; user: AnyUser }
  | { ok: false; error: string };

export async function signInWithPassword(email: string, password: string, role?: Role): Promise<PasswordSignIn> {
  const key = email.toLowerCase().trim();
  if (!DEMO_ACCESS_ENABLED && isPublicDemoAccount(key)) {
    return { ok: false, error: "Demo access is currently by invitation only." };
  }
  if (role) {
    const local = authenticate(email, password, role);
    if (local) return { ok: true, user: publish(local) };
  } else {
    for (const candidate of ["counselor", "client", "business", "vendor", "partner"] as Role[]) {
      const local = authenticate(email, password, candidate);
      if (local) return { ok: true, user: publish(local) };
    }
  }
  const response = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    return { ok: false, error: typeof body.error === "string" ? body.error : "Invalid email or password." };
  }
  if (!body.user) return { ok: false, error: "Invalid email or password." };
  return { ok: true, user: body.user as AnyUser };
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
