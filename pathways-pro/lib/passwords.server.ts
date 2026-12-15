// Server-only demo passwords. Do not import this file from a client component.
const PASSWORDS: Record<string, string> = {
  "master.admin@pathwayspro.app": "MasterAdmin1!",
  "tenantadmin.chicagometro@pathwayspro.app": "TenantAdmin1!",
  "counselor.chicagometro@pathwayspro.app": "TenantUser1!",
  "tenantadmin.lakeshore@pathwayspro.app": "TenantAdmin1!",
  "candace.metcalf@pathwayspro.app": "CRC2026!",
  "demo.counselor@pathwayspro.app": "demo1234",
  "demo.vrspecialist@pathwayspro.app": "demo1234",
  "counselor.demo1@pathwayspro.app": "DemoCounselor1!",
  "counselor.demo2@pathwayspro.app": "DemoCounselor2!",
  "crc.counselor@pathwayspro.app": "CRCdemo2026!",
  "client.chicagometro@pathwayspro.app": "TenantClient1!",
  "client.lakeshore@pathwayspro.app": "TenantClient1!",
  "jordan.hayes@vr.client": "client1234",
  "priya.sharma@vr.client": "client1234",
  "marcus.thomas@vr.client": "client1234",
  "diana.reyes@vr.client": "client1234",
  "leon.washington@vr.client": "client1234",
  "demo.client@pathwayspro.app": "demo1234",
  "demo.student@pathwayspro.app": "demo1234",
  "demo.entrepreneur@pathwayspro.app": "demo1234",
  "client.jobseeker@pathwayspro.app": "ClientA2026!",
  "client.student@pathwayspro.app": "ClientB2026!",
  "client.entrepreneur@pathwayspro.app": "ClientC2026!",
  "hr.metrofoods@pathwayspro.app": "TenantBiz1!",
  "aisha.hassan@acmelogistics.com": "demo1234",
  "j.fontaine@meridianclaims.com": "demo1234",
  "business.smallco@pathwayspro.app": "BizDemo1!",
  "business.corporate@pathwayspro.app": "BizDemo2!",
  "business.nonprofit@pathwayspro.app": "BizDemo3!",
  "damon.r@vocconnections.org": "demo1234",
  "p.osei@piedmontforensic.com": "demo1234",
  "intake@abilitybridge-at.com": "demo1234",
  "training@cornerstoneworkforce.org": "demo1234",
  "vendor.atprovider@pathwayspro.app": "VendorDemo1!",
  "vendor.training@pathwayspro.app": "VendorDemo2!",
  "vendor.accessibility@pathwayspro.app": "VendorDemo3!",
  "jana.weber@northbranchcafe.com": "demo1234",
  "outreach@chicagolibraries.org": "demo1234",
  "partner.community@pathwayspro.app": "PartnerDemo1!",
  "partner.supported@pathwayspro.app": "PartnerDemo2!",
  "partner.internships@pathwayspro.app": "PartnerDemo3!",
};

export function demoPasswordMatches(email: string, password: string): boolean {
  return PASSWORDS[email.toLowerCase()] === password;
}

export function isDemoAccount(email: string): boolean {
  return Object.prototype.hasOwnProperty.call(PASSWORDS, email.toLowerCase());
}
