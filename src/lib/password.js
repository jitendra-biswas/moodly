import "server-only";

import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const HASH_PATTERN = /^scrypt\$16384\$8\$1\$([a-f0-9]{32})\$([a-f0-9]{128})$/i;

export const DUMMY_PASSWORD_HASH = `scrypt$16384$8$1$${"0".repeat(32)}$${"0".repeat(128)}`;

export async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = await scrypt(password, salt, 64, SCRYPT_OPTIONS);
  return `scrypt$16384$8$1$${salt}$${Buffer.from(hash).toString("hex")}`;
}

export async function verifyPassword(password, encodedHash) {
  const match = HASH_PATTERN.exec(encodedHash || "");
  if (!match) return false;

  const expected = Buffer.from(match[2], "hex");
  const actual = Buffer.from(await scrypt(password, match[1], expected.length, SCRYPT_OPTIONS));
  return timingSafeEqual(actual, expected);
}
