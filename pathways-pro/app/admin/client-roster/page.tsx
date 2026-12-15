"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Users, Search, ChevronRight, CircleDot } from "lucide-react";
import { loadSession } from "@/lib/session";
import { getCounselorClients, type ClientUser, type CounselorUser } from "@/lib/users";
import { visibleCounselorsFor } from "@/lib/tenants";

const STATUS_COLORS: Record<ClientUser["status"], string> = {
  Intake: "text-blue-600",
  "Assessment Phase": "text-amber-600",
  "In Training": "text-accent",
  "Job Placement": "text-emerald-600",
};

export default function ClientRosterPage() {
  const router = useRouter();
  const [user, setUser] = useState<CounselorUser | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const session = loadSession();
    if (!session) return router.replace("/");
    if (session.role !== "counselor") return router.replace("/portal");
    setUser(session);
  }, [router]);

  const clients = useMemo(() => {
    if (!user) return [];
    const seen = new Set<string>();
    const roster: ClientUser[] = [];
    for (const counselor of visibleCounselorsFor(user)) {
      for (const client of getCounselorClients(counselor)) {
        if (seen.has(client.caseId)) continue;
        seen.add(client.caseId);
        roster.push(client);
      }
    }
    const q = query.trim().toLowerCase();
    if (!q) return roster;
    return roster.filter(
      (client) =>
        client.name.toLowerCase().includes(q) ||
        client.caseId.toLowerCase().includes(q) ||
        (client.claimNumber ?? "").toLowerCase().includes(q),
    );
  }, [user, query]);

  if (!user) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-3">
            <Users className="w-6 h-6 text-accent" />
            Client Roster
          </h1>
          <p className="text-sm text-ink/60 mt-1">
            {clients.length} client{clients.length === 1 ? "" : "s"} you can open.
          </p>
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
          <Link href="/caseload/new" className="grad-tealblue text-white text-sm font-semibold px-4 py-2 rounded-md whitespace-nowrap">
            New case
          </Link>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink/40" />
            <input
              type="text"
              placeholder="Search by name, case ID, or claim number"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-ink/15 rounded-md text-sm bg-cream/50 focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
            />
          </div>
        </div>
      </div>

      <div className="bg-white border border-ink/10 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-ink/10 bg-ink/[0.02]">
                <th className="text-left px-5 py-3 font-semibold text-ink/70">Client</th>
                <th className="text-left px-5 py-3 font-semibold text-ink/70 hidden sm:table-cell">Case ID</th>
                <th className="text-left px-5 py-3 font-semibold text-ink/70 hidden md:table-cell">Status</th>
                <th className="text-left px-5 py-3 font-semibold text-ink/70 hidden lg:table-cell">Counselor</th>
                <th className="text-left px-5 py-3 font-semibold text-ink/70 hidden md:table-cell">Goal</th>
                <th className="px-3 py-3" />
              </tr>
            </thead>
            <tbody>
              {clients.map((client) => (
                <tr key={client.caseId} className="border-b border-ink/5 hover:bg-ink/[0.02] transition">
                  <td className="px-5 py-3 font-medium">
                    <Link href={`/case/${client.caseId}`} className="hover:text-accent">{client.name}</Link>
                  </td>
                  <td className="px-5 py-3 text-ink/60 hidden sm:table-cell font-mono text-xs">{client.caseId}</td>
                  <td className="px-5 py-3 hidden md:table-cell">
                    <span className={`flex items-center gap-1.5 text-xs font-semibold ${STATUS_COLORS[client.status]}`}>
                      <CircleDot className="w-3 h-3" />
                      {client.status}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-ink/60 hidden lg:table-cell">{client.counselorName}</td>
                  <td className="px-5 py-3 text-ink/60 hidden md:table-cell">{client.goal}</td>
                  <td className="px-3 py-3">
                    <Link href={`/case/${client.caseId}`} className="p-1 text-ink/30 hover:text-accent transition inline-flex" aria-label={`Open ${client.name}`}>
                      <ChevronRight className="w-4 h-4" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {clients.length === 0 && (
          <div className="text-center py-12 text-ink/50 text-sm">No clients match your search.</div>
        )}
      </div>
    </div>
  );
}
