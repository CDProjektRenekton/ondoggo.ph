// Password hashing, tokens, TOTP (authenticator app codes) and encryption of
// stored 2FA secrets. Server-only; uses Node's built-in crypto.

import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";

// ── passwords: scrypt, OWASP-recommended cost (N=2^15, r=8, p=3) ──

const SCRYPT = { N: 2 ** 15, r: 8, p: 3, maxmem: 96 * 1024 * 1024 };

function derive(password: string, salt: Buffer, len: number, opts: typeof SCRYPT) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, len, opts, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, 32, SCRYPT);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [alg, n, r, p, salt, hash] = stored.split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64url");
  const key = await derive(password, Buffer.from(salt, "base64url"), expected.length, { ...SCRYPT, N: Number(n), r: Number(r), p: Number(p) });
  return timingSafeEqual(key, expected);
}

let dummy: Promise<string> | undefined;
/** Spends the same time as a real check, so unknown emails cannot be told apart by timing. */
export async function burnPasswordCheck(password: string) {
  dummy ??= hashPassword("not-a-real-account-password");
  await verifyPassword(password, await dummy);
}

/** Basic strength rules: long, not trivially guessable. Returns an error message or null. */
export function passwordProblem(password: string, email: string, name: string) {
  if (password.length < 12) return "Use at least 12 characters. A short sentence works well.";
  if (password.length > 128) return "Use at most 128 characters.";
  const lower = password.toLowerCase();
  const local = email.split("@")[0]?.toLowerCase() ?? "";
  if ((local.length >= 4 && lower.includes(local)) || (name.length >= 4 && lower.includes(name.toLowerCase())))
    return "Don't use your name or email in your password.";
  if (/^(.)\1+$/.test(password) || /^(?:0123456789|1234567890|qwertyuiop|password|ondoggo)/i.test(password))
    return "That password is too easy to guess.";
  if (new Set(password).size < 6) return "That password is too easy to guess.";
  return null;
}

// ── tokens ──

export const newToken = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const sha256 = (s: string) => createHash("sha256").update(s).digest("base64url");

export function safeEqual(a: string, b: string) {
  const x = createHash("sha256").update(a).digest();
  const y = createHash("sha256").update(b).digest();
  return timingSafeEqual(x, y);
}

// ── encryption of 2FA secrets at rest (AES-256-GCM, key from ADMIN_SECRET) ──

/** ADMIN_SECRET must be set on Vercel. On your own computer a fixed development key is used. */
export function adminSecretConfigured() {
  return (process.env.ADMIN_SECRET?.length ?? 0) >= 32 || !process.env.VERCEL;
}

function key() {
  const secret = process.env.ADMIN_SECRET;
  if (!secret || secret.length < 32) {
    if (process.env.VERCEL) throw new Error("ADMIN_SECRET is missing or shorter than 32 characters.");
    return createHash("sha256").update("ondoggo-local-development-only").digest();
  }
  return createHash("sha256").update(`ondoggo-admin:${secret}`).digest();
}

export function seal(plain: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return ["v1", iv.toString("base64url"), body.toString("base64url"), c.getAuthTag().toString("base64url")].join(".");
}

export function unseal(sealed: string) {
  const [v, iv, body, tag] = sealed.split(".");
  if (v !== "v1" || !iv || !body || !tag) throw new Error("Unknown secret format");
  const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([d.update(Buffer.from(body, "base64url")), d.final()]).toString("utf8");
}

// ── TOTP, RFC 6238: SHA-1, 6 digits, 30-second steps ──

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32(buf: Buffer) {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function fromBase32(s: string) {
  const clean = s.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    value = (value << 5) | B32.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export const newTotpSecret = () => base32(randomBytes(20));

export function totpAt(secretB32: string, step: number, digits = 6) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", fromBase32(secretB32)).update(msg).digest();
  const o = h[h.length - 1] & 15;
  const bin = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(bin % 10 ** digits).padStart(digits, "0");
}

export const totpStep = (ms = Date.now()) => Math.floor(ms / 30_000);

/**
 * Checks a 6-digit code, allowing one step of clock drift either way.
 * Returns the matched step, which the caller stores so the same code can't be used twice.
 */
export function checkTotp(secretB32: string, code: string, lastStep: number) {
  const c = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(c)) return null;
  const now = totpStep();
  for (const step of [now - 1, now, now + 1]) {
    if (step <= lastStep) continue;
    if (safeEqual(totpAt(secretB32, step), c)) return step;
  }
  return null;
}

export function otpauthUri(secretB32: string, email: string) {
  const issuer = "OnDogGo Admin";
  return `otpauth://totp/${encodeURIComponent(`${issuer}:${email}`)}?secret=${secretB32}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

// ── recovery codes: one-time backup codes for a lost phone ──

const RC = "abcdefghjkmnpqrstuvwxyz23456789";
export function newRecoveryCodes(n = 10) {
  return Array.from({ length: n }, () => {
    const s = Array.from({ length: 10 }, () => RC[randomInt(RC.length)]).join("");
    return `${s.slice(0, 5)}-${s.slice(5)}`;
  });
}
export const hashRecoveryCode = (code: string) => sha256(`recovery:${code.toLowerCase().replace(/[^a-z0-9]/g, "")}`);
