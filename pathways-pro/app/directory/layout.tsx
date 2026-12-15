import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Provider directory",
  description: "Find a rehabilitation counselor or agency on Pathways Pro.",
  alternates: { canonical: "/directory" },
  openGraph: { title: "Provider directory · Pathways Pro" },
};

export default function DirectoryLayout({ children }: { children: React.ReactNode }) {
  return children;
}
