import { createHash, randomBytes, timingSafeEqual } from 'crypto';

/**
 * Generates a 256-bit cryptographically random hex token (64 hex chars).
 */
export function generateSecureToken(byteLength = 32): string {
  return randomBytes(byteLength).toString('hex');
}

/**
 * Computes the SHA-256 hex digest of a raw token for safe database storage.
 */
export function hashToken(rawToken: string): string {
  return createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

/**
 * Constant-time comparison for two hex-encoded digests of equal length.
 */
export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  return timingSafeEqual(bufA, bufB);
}
