"use client";

import { useParams } from "next/navigation";
import { OccupationalResearch } from "@/components/OccupationalResearch";

export default function CaseResearchPage() {
  const params = useParams();
  return <OccupationalResearch caseId={String(params.caseId)} />;
}
