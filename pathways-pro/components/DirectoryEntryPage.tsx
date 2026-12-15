"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DirectoryEntryForm } from "@/components/DirectoryEntryForm";
import { loadOpportunities } from "@/lib/employment-partners";
import { getBusinessOrg, getVendorOrg } from "@/lib/business-portal";
import { getPartnerOrg } from "@/lib/employment-partners";
import type { DirectoryInput, DirectoryKind } from "@/lib/directory-entries";
import { loadSession } from "@/lib/session";
import type { CounselorUser } from "@/lib/users";

const BACK: Record<DirectoryKind, { href: string; label: string; title: string }> = {
  vendor: { href: "/dashboard/vendors", label: "Vendors", title: "vendor" },
  business: { href: "/dashboard/business", label: "Business Clients", title: "business client" },
  partner: { href: "/dashboard/partners", label: "Employment Partners", title: "employment partner" },
};

export function DirectoryEntryPage({ kind, recordId }: { kind: DirectoryKind; recordId?: string }) {
  const router = useRouter();
  const [user, setUser] = useState<CounselorUser | null>(null);
  const [initial, setInitial] = useState<DirectoryInput | undefined>(recordId ? undefined : { legalName: "" });
  const [missing, setMissing] = useState(false);
  const back = BACK[kind];

  useEffect(() => {
    const session = loadSession();
    if (!session) return router.replace("/");
    if (session.role !== "counselor") return router.replace("/portal");
    setUser(session);
    if (!recordId) return;
    const loaded = loadInitial(kind, recordId);
    if (!loaded) setMissing(true);
    else setInitial(loaded);
  }, [router, kind, recordId]);

  if (!user || (recordId && initial === undefined && !missing)) return null;
  if (missing || !initial) {
    return (
      <div className="space-y-3">
        <Link href={back.href} className="text-xs text-emerald-700 hover:underline">← {back.label}</Link>
        <h1 className="text-2xl">Not found</h1>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Link href={recordId ? `${back.href}/${recordId}` : back.href} className="text-xs text-emerald-700 hover:underline">← {back.label}</Link>
      <h1 className="text-3xl font-semibold">{recordId ? `Edit ${back.title}` : `Add ${back.title}`}</h1>
      <DirectoryEntryForm kind={kind} counselorEmail={user.email} recordId={recordId} initial={initial} />
    </div>
  );
}

function loadInitial(kind: DirectoryKind, id: string): DirectoryInput | null {
  if (kind === "vendor") {
    const org = getVendorOrg(id);
    if (!org) return null;
    return {
      legalName: org.legalName,
      contact: org.primaryContact,
      email: org.email,
      phone: org.phone,
      street: org.street,
      city: org.hqCity,
      state: org.hqState,
      zip: org.hqZip,
      website: org.website,
      notes: org.notes,
      vendorType: org.vendorType,
      stateVendorId: org.stateVendorId,
      serviceCategories: org.serviceCategories,
      rateNotes: org.rateNotes,
      vendorStatus: org.status,
    };
  }
  if (kind === "business") {
    const org = getBusinessOrg(id);
    if (!org) return null;
    return {
      legalName: org.legalName,
      contact: org.primaryContact,
      email: org.email,
      phone: org.phone,
      street: org.street,
      city: org.hqCity,
      state: org.hqState,
      zip: org.hqZip,
      website: org.website,
      notes: org.notes,
      industry: org.industry,
      size: org.size,
      businessStatus: org.status,
      contractInfo: org.contractInfo,
    };
  }
  const org = getPartnerOrg(id);
  if (!org) return null;
  const opening = loadOpportunities().find((item) => item.id === `${org.id}-directory-opening`);
  return {
    legalName: org.legalName,
    contact: org.primaryContact,
    email: org.email,
    phone: org.phone,
    street: org.street,
    city: org.hqCity,
    state: org.hqState,
    zip: org.hqZip,
    website: org.website,
    notes: org.notes,
    industry: org.industry,
    partnerOrgType: org.partnerOrgType,
    partnerStatus: org.status ?? "prospect",
    customizedEmployment: org.participatesInCustomizedEmployment,
    supportedEmployment: org.participatesInSupportedEmployment,
    hiringNeeds: org.hiringNeeds,
    openingTitle: opening?.title,
    openingWage: opening?.wage,
  };
}
