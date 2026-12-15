"use client";

import { DemoAccessNotice } from "@/components/DemoAccessNotice";

export function LoginDemoEntry() {
  return (
    <div className="bg-white border border-ink/15 rounded-xl p-5">
      <DemoAccessNotice className="text-sm text-ink/75" />
    </div>
  );
}
