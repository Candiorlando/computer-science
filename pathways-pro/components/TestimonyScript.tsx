"use client";

import { useEffect, useRef, useState } from "react";
import {
  TESTIMONY_TITLES,
  TESTIMONY_WATERMARK,
  buildTestimonyScript,
  type TestimonyFacts,
  type TestimonyKind,
} from "@/lib/testimony-script";

const STORAGE_KEY = "pathways-pro:testimony-script-v1";

type StoredScript = {
  text: string;
  origin: "template" | "ai";
  note: string;
  approved: boolean;
  approver: string;
};

function storageId(caseId: string, kind: TestimonyKind, requestId: string): string {
  return `${caseId}:${kind}:${requestId}`;
}

function loadScript(id: string): StoredScript | null {
  if (typeof window === "undefined") return null;
  try {
    const all = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, StoredScript>;
    return all[id] ?? null;
  } catch {
    return null;
  }
}

function saveScript(id: string, script: StoredScript) {
  const all = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, StoredScript>;
  all[id] = script;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
}

export function TestimonyScriptPanel({
  caseId,
  requestId,
  kind,
  facts,
}: {
  caseId: string;
  requestId: string;
  kind: TestimonyKind;
  facts: TestimonyFacts;
}) {
  const id = storageId(caseId, kind, requestId);
  const idRef = useRef(id);
  idRef.current = id;
  const [script, setScript] = useState<StoredScript | null>(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    setScript(loadScript(id));
  }, [id]);

  function write(next: StoredScript) {
    setScript(next);
    saveScript(id, next);
  }

  async function draft() {
    const draftId = id;
    setStatus("Drafting from this case…");
    const response = await fetch("/api/testimony-script", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ facts }),
    });
    if (idRef.current !== draftId) return;
    const payload = await response.json();
    if (!response.ok) {
      const fallback = buildTestimonyScript(facts);
      write({ text: fallback, origin: "template", note: "The draft service was unavailable, so the template was kept.", approved: false, approver: "" });
      setStatus("Template draft.");
      return;
    }
    write({
      text: payload.text,
      origin: payload.origin === "ai" ? "ai" : "template",
      note: payload.note ?? "",
      approved: false,
      approver: "",
    });
    setStatus(payload.note ?? "");
  }

  function download() {
    if (!script) return;
    const blob = new Blob([script.text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${caseId}-${kind}-testimony-prep.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section id="testimony-script" className="saas-card space-y-3">
      <h2 className="text-xl font-semibold">Testimony script — {TESTIMONY_TITLES[kind]}</h2>
      <p className="text-sm font-semibold">{TESTIMONY_WATERMARK}</p>
      <p className="text-sm text-ink/70">The draft uses this case’s entered report, records, data pulls, and references. The expert edits it and approves it. Empty facts stay [FILL IN].</p>
      <div className="no-print flex flex-wrap gap-2">
        <button type="button" className="bg-emerald-800 text-white rounded-md px-3 py-2 text-sm" onClick={draft}>Draft from case data</button>
        <button type="button" className="border border-ink/20 rounded-md px-3 py-2 text-sm" onClick={download} disabled={!script}>Export</button>
        <button type="button" className="border border-ink/20 rounded-md px-3 py-2 text-sm" onClick={() => window.print()}>Print / Save as PDF</button>
        {script && !script.approved ? (
          <button
            type="button"
            className="border border-ink/20 rounded-md px-3 py-2 text-sm"
            onClick={() => {
              const name = window.prompt("Type your name to approve this prep draft") ?? "";
              if (!name.trim() || !script) return;
              write({ ...script, approved: true, approver: name.trim() });
            }}
          >
            Approve draft
          </button>
        ) : null}
      </div>
      {status ? <p className="text-sm">{status}</p> : null}
      {script?.approved ? <p className="text-sm">Approved by {script.approver}. Editing returns it to draft.</p> : null}
      {script ? (
        <textarea
          value={script.text}
          rows={18}
          className="w-full border border-ink/15 rounded-md px-3 py-2 text-sm"
          onChange={(event) => write({ ...script, text: event.target.value, approved: false, approver: "" })}
        />
      ) : <p className="text-sm">No script is saved on this case yet.</p>}
    </section>
  );
}
