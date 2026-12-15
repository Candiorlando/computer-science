import assert from "node:assert/strict";
import test from "node:test";
import { defaultInviteBody, inviteStatus, renderInvite } from "../lib/demo-invite";

test("the invite text includes one link and no password", () => {
  const text = renderInvite({
    body: defaultInviteBody(),
    name: "Riley Quinn",
    organization: "North Office",
    expiresAt: new Date("2026-12-29T00:00:00.000Z"),
    inviteLink: "https://www.pathwayspro.app/invite?token=secret-token",
  });
  assert.match(text, /Riley Quinn/);
  assert.match(text, /https:\/\/www\.pathwayspro\.app\/invite\?token=secret-token/);
  assert.equal(text.includes("password:"), false);
  assert.equal(inviteStatus({ status: "sent", expiresAt: new Date("2020-01-01") }), "expired");
  assert.equal(inviteStatus({ status: "accepted", expiresAt: new Date("2020-01-01") }), "accepted");
});
