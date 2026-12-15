"use client";

import { useEffect, useState } from "react";
import { loginPath } from "@/lib/client-auth";
import { loadSession } from "@/lib/session";

export function useRequireSession(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const session = loadSession();
    if (!session) {
      const next = window.location.pathname + window.location.search;
      window.location.replace(loginPath(next));
      return;
    }
    setReady(true);
  }, []);
  return ready;
}
