import assert from "node:assert/strict";
import test from "node:test";
import { hashToken, tooManyFailures } from "../lib/auth-server";

test("login locks after eight failures and session tokens are hashed", () => {
  assert.equal(tooManyFailures(7), false);
  assert.equal(tooManyFailures(8), true);
  const hashed = hashToken("example-token");
  assert.notEqual(hashed, "example-token");
  assert.equal(hashed, hashToken("example-token"));
});
