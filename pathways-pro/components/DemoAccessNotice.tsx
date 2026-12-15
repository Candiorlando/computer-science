import Link from "next/link";
import {
  DEMO_ACCESS_ENABLED,
  DEMO_INVITE_ONLY_MESSAGE,
  isClosedDemoHref,
} from "@/lib/demo-access";

export function DemoAccessNotice({
  className = "text-sm text-ink/70",
}: {
  className?: string;
}) {
  return <span className={`block ${className}`}>{DEMO_INVITE_ONLY_MESSAGE}</span>;
}

export function DemoPathLink({
  href,
  className,
  noticeClassName = "text-sm text-ink/70",
  children,
}: {
  href: string;
  className?: string;
  noticeClassName?: string;
  children: React.ReactNode;
}) {
  if (!DEMO_ACCESS_ENABLED && isClosedDemoHref(href)) {
    return <DemoAccessNotice className={noticeClassName} />;
  }
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}
