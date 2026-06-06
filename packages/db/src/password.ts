// Password hashing for the credential auth path (RAYAAAA-37).
//
// We never store plaintext passwords. Hashes use `scrypt` from Node's built-in
// `node:crypto` — a memory-hard KDF on the OWASP-approved list — so we add no
// dependency and no native build step (keeps CI/Docker portable and avoids
// supply-chain surface for a security-critical primitive).
//
// Stored format is self-describing so parameters can be raised later without a
// data migration; older hashes keep verifying against the params baked into the
// string:
//
//   scrypt$<N>$<r>$<p>$<saltB64>$<hashB64>
//
import {
  randomBytes,
  scrypt as scryptCb,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb) as (
  password: string | Buffer,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number },
) => Promise<Buffer>;

// Cost parameters. N=2^15 with r=8,p=1 is a sane 2024-era baseline; maxmem is
// raised because the default (32 MiB) is too low for N=32768 (≈ 128*N*r bytes).
const PARAMS = { N: 32768, r: 8, p: 1 } as const;
const KEYLEN = 64;
const SALT_BYTES = 16;
const MAXMEM = 64 * 1024 * 1024;

/** Hash a plaintext password into a self-describing `scrypt$...` string. */
export async function hashPassword(plain: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const derived = await scrypt(plain, salt, KEYLEN, { ...PARAMS, maxmem: MAXMEM });
  return [
    "scrypt",
    PARAMS.N,
    PARAMS.r,
    PARAMS.p,
    salt.toString("base64"),
    derived.toString("base64"),
  ].join("$");
}

/**
 * Verify a plaintext password against a stored hash. Returns `false` (never
 * throws) for malformed or unrecognized hashes, so a corrupt row reads as a
 * failed login rather than a 500. Comparison is constant-time.
 */
export async function verifyPassword(
  plain: string,
  stored: string,
): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;

  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p)) {
    return false;
  }

  let salt: Buffer;
  let expected: Buffer;
  try {
    salt = Buffer.from(parts[4]!, "base64");
    expected = Buffer.from(parts[5]!, "base64");
  } catch {
    return false;
  }
  if (salt.length === 0 || expected.length === 0) return false;

  const derived = await scrypt(plain, salt, expected.length, {
    N,
    r,
    p,
    maxmem: MAXMEM,
  });
  // Lengths match by construction (keylen = expected.length), so timingSafeEqual
  // is safe to call directly.
  return timingSafeEqual(derived, expected);
}
