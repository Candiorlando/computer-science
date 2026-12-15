"use client";

import { useParams } from "next/navigation";
import { DirectoryEntryPage } from "@/components/DirectoryEntryPage";

export default function EditPartnerPage() {
  const params = useParams();
  return <DirectoryEntryPage kind="partner" recordId={String(params.id)} />;
}
