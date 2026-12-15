import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  DEMO_ACCESS_ENABLED,
  DEMO_INVITE_ONLY_MESSAGE,
  MASTER_ADMIN_EMAIL,
  isClosedDemoHref,
  isPublicDemoAccount,
} from "../lib/demo-access";
import {
  demoPasswordMatches,
  demoRosterMatchesFlagList,
  evaluateLogin,
  isDemoAccount,
} from "../lib/passwords.server";

test("public demo access is off by default", () => {
  assert.equal(DEMO_ACCESS_ENABLED, false);
  assert.equal(DEMO_INVITE_ONLY_MESSAGE, "Demo access is currently by invitation only.");
});

test("demo account records are still registered", () => {
  assert.equal(demoRosterMatchesFlagList(), true);
  assert.equal(isDemoAccount("demo.counselor@pathwayspro.app"), true);
  assert.equal(isDemoAccount(MASTER_ADMIN_EMAIL), true);
  assert.equal(isPublicDemoAccount("demo.client@pathwayspro.app"), true);
  assert.equal(isPublicDemoAccount(MASTER_ADMIN_EMAIL), false);
});

test("demo passwords and one-click demo sign-in are rejected while the flag is off", () => {
  assert.equal(demoPasswordMatches("demo.counselor@pathwayspro.app", "demo1234"), false);
  assert.equal(demoPasswordMatches("demo.client@pathwayspro.app", "demo1234"), false);
  assert.equal(demoPasswordMatches("candace.metcalf@pathwayspro.app", "CRC2026!"), false);
  assert.equal(demoPasswordMatches("aisha.hassan@acmelogistics.com", "demo1234"), false);
  assert.equal(demoPasswordMatches(MASTER_ADMIN_EMAIL, "MasterAdmin1!"), false);

  const passwordAttempt = evaluateLogin({
    email: "demo.counselor@pathwayspro.app",
    password: "demo1234",
  });
  assert.equal(passwordAttempt.kind, "reject");
  if (passwordAttempt.kind === "reject") {
    assert.equal(passwordAttempt.status, 403);
    assert.equal(passwordAttempt.error, DEMO_INVITE_ONLY_MESSAGE);
  }

  const oneClick = evaluateLogin({ demoEmail: "demo.client@pathwayspro.app" });
  assert.equal(oneClick.kind, "reject");
  if (oneClick.kind === "reject") {
    assert.equal(oneClick.status, 403);
    assert.equal(oneClick.error, DEMO_INVITE_ONLY_MESSAGE);
  }
});

test("the previous master password no longer signs in", () => {
  const previous = evaluateLogin({
    email: MASTER_ADMIN_EMAIL,
    password: "MasterAdmin1!",
  });
  assert.equal(previous.kind, "reject");
  if (previous.kind === "reject") assert.equal(previous.status, 401);
});

test("login, signin, and business pages do not render the public demo controls", () => {
  const login = readFileSync(new URL("../app/login/page.tsx", import.meta.url), "utf8");
  const signin = readFileSync(new URL("../components/AuthPanels.tsx", import.meta.url), "utf8");
  const business = readFileSync(new URL("../app/business/page.tsx", import.meta.url), "utf8");
  assert.equal(login.includes("Try Demo"), false);
  assert.equal(login.includes("Launch Demo"), false);
  assert.equal(signin.includes("One-click demo"), false);
  assert.equal(signin.includes("Demo account:"), false);
  assert.equal(business.includes("Sign in with the demo launcher"), false);
});

test("closed demo paths are the public demo entry points", () => {
  assert.equal(isClosedDemoHref("/demo"), true);
  assert.equal(isClosedDemoHref("/request-demo"), true);
  assert.equal(isClosedDemoHref("/onboarding?mode=demo"), true);
  assert.equal(isClosedDemoHref("/login"), false);
  assert.equal(isClosedDemoHref("/contact"), false);
});
