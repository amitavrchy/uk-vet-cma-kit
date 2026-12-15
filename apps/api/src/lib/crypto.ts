import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';

const BCRYPT_COST = process.env.NODE_ENV === 'test' ? 4 : 12;

export const hashPassword = (pw: string): Promise<string> => bcrypt.hash(pw, BCRYPT_COST);
export const verifyPassword = (pw: string, hash: string): Promise<boolean> => bcrypt.compare(pw, hash);

/** Dummy hash so unknown-email logins cost the same as wrong-password logins (no user enumeration by timing). */
export const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 4);

/** 32 random bytes, URL-safe. The raw token goes to the client; only its hash is stored. */
export const newToken = (): string => randomBytes(32).toString('base64url');
export const hashToken = (t: string): string => createHash('sha256').update(t).digest('hex');

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}
