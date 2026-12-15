import assert from "node:assert/strict";
import test from "node:test";
import { buildBusiness, buildPartner, buildVendor, directoryId } from "../lib/directory-entries";

test("a vendor can be added with no rate and no email", () => {
  const result = buildVendor(
    {
      legalName: "Lakeshore Job Coaching",
      contact: "Mina Cole",
      city: "Chicago",
      state: "il",
      zip: "60601",
      vendorType: "crp",
      serviceCategories: "Job coaching",
    },
    [],
  );
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.org.id, "vendor-lakeshore-job-coaching");
  assert.equal(result.org.rateNotes, undefined);
  assert.equal(result.org.email, undefined);
  assert.equal(result.org.hqState, "IL");
  assert.equal(result.org.status, "prospect");
  assert.equal(directoryId("vendor", "Lakeshore Job Coaching", [result.org.id]), "vendor-lakeshore-job-coaching-2");
});

test("editing a business keeps the id and stores contract notes", () => {
  const created = buildBusiness({ legalName: "North Clinic", industry: "Health", contractInfo: "Annual referral agreement" }, [], "org-north-clinic", "2026-01-01T00:00:00.000Z");
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const edited = buildBusiness({ legalName: "North Clinic Group", industry: "Health", contractInfo: "Renewed 2026" }, ["org-north-clinic"], "org-north-clinic", created.org.createdAt);
  assert.equal(edited.ok, true);
  if (!edited.ok) return;
  assert.equal(edited.org.id, "org-north-clinic");
  assert.equal(edited.org.createdAt, "2026-01-01T00:00:00.000Z");
  assert.equal(edited.org.contractInfo, "Renewed 2026");
});

test("an employment partner stores hiring needs without a message", () => {
  const result = buildPartner(
    {
      legalName: "River Books",
      partnerOrgType: "small-employer",
      hiringNeeds: "Morning shelving",
      openingTitle: "Shelver",
      supportedEmployment: true,
    },
    [],
  );
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.org.hiringNeeds, "Morning shelving");
  assert.equal(result.org.participatesInSupportedEmployment, true);
  assert.equal(result.org.email, undefined);
});
