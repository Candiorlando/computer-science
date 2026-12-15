"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { NewCaseForm } from "@/components/NewCaseForm";
import { loadSession } from "@/lib/session";
import type { CounselorUser } from "@/lib/users";

export default function NewCasePage() {
  const router = useRouter();
  const [user, setUser] = useState<CounselorUser | null>(null);

  useEffect(() => {
    const session = loadSession();
    if (!session) return router.replace("/");
    if (session.role !== "counselor") return router.replace("/portal");
    setUser(session);
  }, [router]);

  if (!user) return null;

  return (
    <div className="space-y-4">
      <Link href="/caseload" className="text-xs text-emerald-700 hover:underline">← Caseload</Link>
      <h1 className="text-3xl font-semibold">New client case</h1>
      <p className="text-sm text-ink/65 max-w-2xl">
        The case is added to your caseload and the client roster. Contact information can be left blank. The client is not emailed unless you check that option.
      </p>
      <NewCaseForm counselor={user} />
    </div>
  );
}
