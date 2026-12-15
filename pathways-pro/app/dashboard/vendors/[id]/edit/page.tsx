"use client";

import { useParams } from "next/navigation";
import { DirectoryEntryPage } from "@/components/DirectoryEntryPage";

export default function EditVendorPage() {
  const params = useParams();
  return <DirectoryEntryPage kind="vendor" recordId={String(params.id)} />;
}
