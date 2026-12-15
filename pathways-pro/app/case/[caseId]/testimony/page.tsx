"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { TestimonyScriptPanel } from "@/components/TestimonyScript";
import { caseAccess } from "@/lib/counselor-cases";
import { filterHypothetical, skillFromSvp, type Hypothetical, type VocationalProfile } from "@/lib/hypo-filter";
import { loadSession } from "@/lib/session";
import {
  TESTIMONY_TITLES,
  blankFacts,
  isTestimonyKind,
  type TestimonyFacts,
  type TestimonyHypothetical,
  type TestimonyJob,
  type TestimonyKind,
} from "@/lib/testimony-script";
import { findClientByCaseId, type CounselorUser } from "@/lib/users";

const HYPO_KEY = "pathways-pro:hypo-filters-v1";

type SavedHypo = {
  profile?: {
    clientName?: string;
    transferableSkills?: string;
    pastWork?: { title?: string; dot?: string; svp?: number; skill?: string; exertionGenerally?: string }[];
    location?: { state?: string; zip?: string; city?: string };
  };
  hypotheticals?: { label?: string; wording?: string; limits?: { offTaskPercent?: number; absencesPerMonth?: number } }[];
};

function savedHypo(caseId: string): SavedHypo | null {
  if (typeof window === "undefined") return null;
  try {
    const all = JSON.parse(window.localStorage.getItem(HYPO_KEY) || "{}") as Record<string, SavedHypo[]>;
    return all[caseId]?.[0] ?? null;
  } catch {
    return null;
  }
}

function jobFromPast(work: NonNullable<SavedHypo["profile"]>["pastWork"]): TestimonyJob[] {
  return (work ?? []).map((item) => ({
    title: item.title ?? "",
    dot: item.dot ?? "",
    national: "",
    exertion: item.exertionGenerally ?? "",
    skill: item.skill ?? "",
    svp: item.svp == null ? "" : String(item.svp),
  }));
}

function hypotheticalsFrom(saved: SavedHypo | null): TestimonyHypothetical[] {
  if (!saved?.profile || !saved.hypotheticals?.length) return [];
  return saved.hypotheticals.map((item) => {
    const offTask = item.limits?.offTaskPercent == null ? "" : String(item.limits.offTaskPercent);
    const absences = item.limits?.absencesPerMonth == null ? "" : String(item.limits.absencesPerMonth);
    try {
      const result = filterHypothetical(saved.profile as VocationalProfile, item as Hypothetical);
      const jobs = result.precludedAll ? [] : result.otherWork.filter((job) => job.withinHypothetical).slice(0, 8).map((job) => ({
        title: job.title,
        dot: job.dot,
        national: job.national == null ? "" : `${job.national} derived`,
        exertion: job.strength,
        skill: skillFromSvp(job.svp),
        svp: String(job.svp),
      }));
      return {
        label: item.label ?? "",
        wording: item.wording ?? "",
        offTask,
        absences,
        jobs,
        finding: result.precludedAll ? result.reason : "",
      };
    } catch {
      return { label: item.label ?? "", wording: item.wording ?? "", offTask, absences, jobs: [] };
    }
  });
}

export default function TestimonyPage() {
  const router = useRouter();
  const params = useParams();
  const caseId = String(params.caseId);
  const [user, setUser] = useState<CounselorUser | null>(null);
  const [kind, setKind] = useState<TestimonyKind>("ssa-hearing");
  const [saved, setSaved] = useState<SavedHypo | null>(null);

  useEffect(() => {
    const session = loadSession();
    if (!session) {
      router.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    if (session.role !== "counselor") {
      router.replace("/portal");
      return;
    }
    setUser(session);
    setSaved(savedHypo(caseId));
  }, [caseId, router]);

  const client = findClientByCaseId(caseId);
  const facts = useMemo<TestimonyFacts>(() => {
    const base = blankFacts(kind, caseId);
    base.clientName = client?.name || saved?.profile?.clientName || "";
    base.expertName = user?.name ?? "";
    base.credentials = user?.credentials ?? "";
    base.pastWork = jobFromPast(saved?.profile?.pastWork);
    base.transferableSkills = saved?.profile?.transferableSkills ?? "";
    base.hypotheticals = hypotheticalsFrom(saved);
    return base;
  }, [kind, caseId, client, saved, user]);

  if (!user) return null;
  const access = caseAccess(user, caseId);
  if (!client || access === "missing") {
    return <div className="space-y-3"><Link href="/caseload" className="text-sm text-emerald-700 hover:underline">← Caseload</Link><h1 className="text-2xl">Case not found</h1></div>;
  }
  if (access === "denied") {
    return <div className="space-y-3"><Link href="/caseload" className="text-sm text-emerald-700 hover:underline">← Caseload</Link><h1 className="text-2xl">Case not permitted</h1></div>;
  }

  return (
    <div className="space-y-4">
      <Link href={`/case/${caseId}`} className="text-sm text-emerald-700 hover:underline">← {client.name}</Link>
      <h1 className="text-3xl font-semibold">Testimony script</h1>
      <label className="block text-sm max-w-md">
        Service type
        <select
          className="mt-1 w-full border border-ink/15 rounded-md px-3 py-2"
          value={kind}
          onChange={(event) => {
            const next = event.target.value;
            if (isTestimonyKind(next)) setKind(next);
          }}
        >
          {Object.entries(TESTIMONY_TITLES).map(([id, title]) => <option key={id} value={id}>{title}</option>)}
        </select>
      </label>
      <p className="text-sm text-ink/70">SSA hearing scripts use saved Hypo Filter results for this case and stay on DOT and SCO.</p>
      <TestimonyScriptPanel caseId={caseId} requestId="case" kind={kind} facts={facts} />
    </div>
  );
}
