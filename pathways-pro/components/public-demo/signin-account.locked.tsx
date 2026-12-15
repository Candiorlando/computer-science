"use client";

import { DemoAccessNotice } from "@/components/DemoAccessNotice";

export function SignInDemoAccount(_props: { role: "counselor" | "client" }) {
  return (
    <div className="border-t border-ink/10 pt-4">
      <DemoAccessNotice />
    </div>
  );
}
