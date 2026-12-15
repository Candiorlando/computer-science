"use client";

import { useState } from "react";
import { OccupationalResearch } from "@/components/OccupationalResearch";

export default function ForensicResearchPage() {
  const [caseId, setCaseId] = useState("VR-DEMO-0002");
  return (
    <div className="space-y-4">
      <label className="no-print block text-sm max-w-xs">
        Case
        <input value={caseId} onChange={(event) => setCaseId(event.target.value.trim())} className="mt-1 w-full border border-ink/15 rounded-md px-2 py-1" />
      </label>
      <OccupationalResearch caseId={caseId || "VR-DEMO-0002"} />
    </div>
  );
}
