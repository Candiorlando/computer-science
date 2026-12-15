import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to Pathways Pro or launch a demo role.",
  alternates: { canonical: "/login" },
  openGraph: { title: "Sign in · Pathways Pro" },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
