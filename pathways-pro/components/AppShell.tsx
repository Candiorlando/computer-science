"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { loginPath } from "@/lib/client-auth";
import { clearSession, loadSession } from "@/lib/session";
import { isAdminRole } from "@/lib/rbac";
import type { AnyUser } from "@/lib/users";
import { LeftNav } from "./LeftNav";
import { ClientTopNav } from "./ClientTopNav";
import { MarketingHeader } from "./MarketingHeader";
import { SiteFooter } from "./SiteFooter";

// AppShell decides which chrome wraps the page:
//
//  - Authenticated admin/counselor → left sidebar nav (full case management).
//  - Authenticated client/vendor/partner → simplified top header nav.
//  - Unauthenticated / public routes → marketing header with centered nav.

const PUBLIC_PREFIXES = [
  "/",
  "/business",
  "/accessibility",
  "/privacy",
  "/careers",
  "/training",
  "/about",
  "/mission",
  "/features",
  "/contact",
  "/demo",
  "/terms",
  "/employment-partners",
  "/onboarding",
  "/request-demo",
  "/signin",
  "/login",
  "/claim-account",
  "/services",
  "/partners",
  "/values",
  "/directory",
];

function isPublicPath(pathname: string): boolean {
  if (pathname === "/" || pathname === "/business") return true;
  return PUBLIC_PREFIXES.some(
    (p) => p !== "/" && pathname.startsWith(p) && !pathname.startsWith(p + "-"),
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AnyUser | null>(null);
  const [mounted, setMounted] = useState(false);

  const onPublicPage = isPublicPath(pathname);

  useEffect(() => {
    const session = loadSession();
    setUser(session);
    setMounted(true);
    if (!session && !onPublicPage) {
      const next = pathname + window.location.search;
      router.replace(loginPath(next));
      return;
    }
    if (session?.role === "counselor" && session.demoAccess) {
      void fetch("/api/demo-access").then(async (response) => {
        if (response.status !== 403) return;
        clearSession();
        router.replace("/login?demo=ended");
      });
    }
  }, [pathname, router, onPublicPage]);

  // Public pages render on the server. Gating them on a client mount left
  // the prerendered document as an empty <main>, so the home page looked
  // blank until JavaScript hydrated.
  if (onPublicPage) {
    return (
      <>
        <MarketingHeader />
        <main id="content" className="max-w-6xl mx-auto px-6 py-10">{children}</main>
        <SiteFooter />
      </>
    );
  }

  if (!mounted) return <main id="content" />;
  if (!user) {
    return (
      <main id="content" className="max-w-6xl mx-auto px-6 py-10">
        <p className="text-sm text-ink/70">Sign in to continue.</p>
      </main>
    );
  }

  // Admin / Counselor — full sidebar layout.
  if (isAdminRole(user.role)) {
    return (
      <div className="flex min-h-screen">
        <LeftNav />
        <div className="flex-1 min-w-0 flex flex-col">
          <main id="content" className="flex-1 px-6 md:px-10 py-8 max-w-6xl w-full mx-auto">
            {children}
          </main>
          <SiteFooter />
        </div>
      </div>
    );
  }

  // Client / Vendor / Business / Partner — simplified top header layout.
  return (
    <div className="min-h-screen flex flex-col">
      <ClientTopNav />
      <main id="content" className="flex-1 px-6 md:px-10 py-8 max-w-6xl w-full mx-auto">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
