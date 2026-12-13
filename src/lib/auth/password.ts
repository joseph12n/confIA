import {
  createHmac,
  randomBytes,
  randomInt,
  scrypt as scryptCallback,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: Buffer,
  keyLength: number
) => Promise<Buffer>;

const DOCUMENT_PATTERN = /^\d{6,10}$/;
const SALT_BYTES = 16;
const KEY_BYTES = 64;
const PASSWORD_SCHEME = "scrypt";
const TEMPORARY_PASSWORD_LENGTH = 14;
const TEMPORARY_PASSWORD_ALPHABET =
  "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function isValidDocument(document: string): boolean {
  return DOCUMENT_PATTERN.test(document);
}

export function hashDocument(document: string, pepper: string): string {
  return createHmac("sha256", pepper).update(document).digest("hex");
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const derived = await scrypt(password, salt, KEY_BYTES);
  return `${PASSWORD_SCHEME}:${salt.toString("hex")}:${derived.toString("hex")}`;
}

export async function verifyPassword(
  password: string,
  stored: string
): Promise<boolean> {
  const [scheme, saltHex, hashHex] = stored.split(":");
  if (scheme !== PASSWORD_SCHEME || !saltHex || !hashHex) {
    return false;
  }

  const expected = Buffer.from(hashHex, "hex");
  if (expected.length === 0) {
    return false;
  }

  const derived = await scrypt(password, Buffer.from(saltHex, "hex"), expected.length);
  if (derived.length !== expected.length) {
    return false;
  }

  return timingSafeEqual(expected, derived);
}

export function generateTemporaryPassword(): string {
  let password = "";
  for (let index = 0; index < TEMPORARY_PASSWORD_LENGTH; index += 1) {
    password += TEMPORARY_PASSWORD_ALPHABET[randomInt(TEMPORARY_PASSWORD_ALPHABET.length)];
  }
  return password;
}
