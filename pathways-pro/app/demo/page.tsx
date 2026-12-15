import { DemoAccessNotice } from "@/components/DemoAccessNotice";
import { DEMO_ACCESS_ENABLED } from "@/lib/demo-access";
import { redirect } from "next/navigation";

export default function DemoPage() {
  if (DEMO_ACCESS_ENABLED) redirect("/request-demo");

  return (
    <div className="max-w-xl mx-auto py-16 px-6 space-y-4">
      <h1 className="text-3xl tracking-tight">Demo</h1>
      <DemoAccessNotice className="text-base text-ink/80" />
    </div>
  );
}
