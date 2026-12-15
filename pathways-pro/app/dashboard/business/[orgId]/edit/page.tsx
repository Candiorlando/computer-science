"use client";

import { useParams } from "next/navigation";
import { DirectoryEntryPage } from "@/components/DirectoryEntryPage";

export default function EditBusinessPage() {
  const params = useParams();
  return <DirectoryEntryPage kind="business" recordId={String(params.orgId)} />;
}
