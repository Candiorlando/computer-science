import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

// Same scrypt construction as masterPasswordMatches. The plaintext
// password is never stored or logged.

const KEY_LEN = 64;

export function hashDemoPassword(password: string): { saltHex: string; hashHex: string } {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, KEY_LEN);
  return { saltHex: salt.toString("hex"), hashHex: hash.toString("hex") };
}

export function verifyDemoPassword(password: string, saltHex: string, hashHex: string): boolean {
  let salt: Buffer;
  let expected: Buffer;
  try {
    salt = Buffer.from(saltHex, "hex");
    expected = Buffer.from(hashHex, "hex");
  } catch {
    return false;
  }
  if (salt.length === 0 || expected.length === 0) return false;
  const actual = scryptSync(password, salt, expected.length);
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}
