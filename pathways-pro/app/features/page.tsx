import type { Metadata } from "next";
import { DemoPathLink } from "@/components/DemoAccessNotice";

export const metadata: Metadata = {
  title: "Platform features",
  description: "What Pathways Pro is built to coordinate across rehabilitation practice.",
  alternates: { canonical: "/features" },
  openGraph: { title: "Platform features · Pathways Pro" },
};

const features = [
  { title: "Case work in one place", text: "Caseload, case files, service assignment, and the hypo filter live on the same client record." },
  { title: "Forensic and vocational cases", text: "Open a vocational rehabilitation case or a forensic case, including SSA vocational expert, workers' compensation, personal injury, long-term disability, and family law." },
  { title: "Labor market evidence", text: "National workbook job counts sit beside BLS employment and wages for the client's state and metro area." },
  { title: "Network directories", text: "Add vendors, business clients, and employment partners without sending an email." },
];

export default function FeaturesPage() {
  return (
    <div className="space-y-8 max-w-3xl">
      <header className="space-y-3">
        <p className="text-xs uppercase tracking-widest text-accent">Platform</p>
        <h1 className="text-4xl tracking-tight">What Pathways Pro coordinates</h1>
        <p className="text-ink/70">
          The product is in active development. These are the working parts a counselor can use in the demo.
        </p>
      </header>
      <ul className="space-y-4">
        {features.map((feature) => (
          <li key={feature.title} className="border border-ink/10 rounded-xl p-5 bg-white">
            <h2 className="text-xl font-semibold">{feature.title}</h2>
            <p className="text-sm text-ink/70 mt-1">{feature.text}</p>
          </li>
        ))}
      </ul>
      <p className="text-sm">
        <DemoPathLink href="/request-demo" className="text-emerald-800 underline" noticeClassName="text-sm text-ink/70">
          Request a demo
        </DemoPathLink>
      </p>
    </div>
  );
}
