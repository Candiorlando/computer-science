// Single switch for public demo sign-in and self-serve demo paths.
// Leave this false. Set it to true to restore demo account logins, /demo,
// onboarding?mode=demo, try-demo calls to action, and demo-request intake.
// next.config.js reads this line and, while it is false, leaves the login
// Try Demo control and the /signin and /business demo addresses out of the
// client build. Demo records stay in the app either way.
export const DEMO_ACCESS_ENABLED = false;

export const DEMO_INVITE_ONLY_MESSAGE =
  "Demo access is currently by invitation only.";

export const MASTER_ADMIN_EMAIL = "master.admin@pathwayspro.app";

// Seeded accounts whose passwords live only on the server. Master admin is
// not in this list. Do not delete these addresses when demo access is off.
export const DEMO_ACCOUNT_EMAILS = [
  "tenantadmin.chicagometro@pathwayspro.app",
  "counselor.chicagometro@pathwayspro.app",
  "tenantadmin.lakeshore@pathwayspro.app",
  "candace.metcalf@pathwayspro.app",
  "demo.counselor@pathwayspro.app",
  "demo.vrspecialist@pathwayspro.app",
  "counselor.demo1@pathwayspro.app",
  "counselor.demo2@pathwayspro.app",
  "crc.counselor@pathwayspro.app",
  "client.chicagometro@pathwayspro.app",
  "client.lakeshore@pathwayspro.app",
  "jordan.hayes@vr.client",
  "priya.sharma@vr.client",
  "marcus.thomas@vr.client",
  "diana.reyes@vr.client",
  "leon.washington@vr.client",
  "demo.client@pathwayspro.app",
  "demo.student@pathwayspro.app",
  "demo.entrepreneur@pathwayspro.app",
  "client.jobseeker@pathwayspro.app",
  "client.student@pathwayspro.app",
  "client.entrepreneur@pathwayspro.app",
  "hr.metrofoods@pathwayspro.app",
  "aisha.hassan@acmelogistics.com",
  "j.fontaine@meridianclaims.com",
  "business.smallco@pathwayspro.app",
  "business.corporate@pathwayspro.app",
  "business.nonprofit@pathwayspro.app",
  "damon.r@vocconnections.org",
  "p.osei@piedmontforensic.com",
  "intake@abilitybridge-at.com",
  "training@cornerstoneworkforce.org",
  "vendor.atprovider@pathwayspro.app",
  "vendor.training@pathwayspro.app",
  "vendor.accessibility@pathwayspro.app",
  "jana.weber@northbranchcafe.com",
  "outreach@chicagolibraries.org",
  "partner.community@pathwayspro.app",
  "partner.supported@pathwayspro.app",
  "partner.internships@pathwayspro.app",
] as const;

const DEMO_ACCOUNT_SET = new Set<string>(DEMO_ACCOUNT_EMAILS);

export function isPublicDemoAccount(email: string): boolean {
  return DEMO_ACCOUNT_SET.has(email.toLowerCase().trim());
}

export function isClosedDemoHref(href: string): boolean {
  const path = href.split("#")[0] ?? href;
  return (
    path === "/demo" ||
    path.startsWith("/demo?") ||
    path.startsWith("/request-demo") ||
    path.includes("mode=demo")
  );
}
