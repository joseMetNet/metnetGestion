import "server-only";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify<string, Buffer, number, Buffer>(scrypt);
const UNKNOWN_USER_HASH = `scrypt:${"0".repeat(32)}:${"0".repeat(128)}`;
const HASH_LENGTH = 64;

export async function verifyPassword(password: string, storedHash = UNKNOWN_USER_HASH): Promise<boolean> {
  const [algorithm, salt, hash] = storedHash.split(":");
  if (algorithm !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "hex");
  const actual = await scryptAsync(password, Buffer.from(salt, "hex"), expected.length);
  return timingSafeEqual(actual, expected);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, HASH_LENGTH);
  return `scrypt:${salt.toString("hex")}:${hash.toString("hex")}`;
}

export function generateTemporaryPassword(): string {
  return randomBytes(12).toString("base64url");
}
