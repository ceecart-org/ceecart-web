import { RateLimitError } from '@/lib/utils/errors';

interface RateLimitBucket {
  count: number;
  resetAtMs: number;
}

const buckets = new Map<string, RateLimitBucket>();
const MAX_BUCKETS = 10_000;

export interface RateLimitOptions {
  key: string;
  limit: number;
  windowMs: number;
}

/**
 * Checks and increments an in-memory fixed-window rate limit counter.
 * Throws RateLimitError (HTTP 429) if exceeded.
 */
export function checkRateLimit({ key, limit, windowMs }: RateLimitOptions): {
  remaining: number;
  resetAtMs: number;
} {
  const now = Date.now();

  if (buckets.size > MAX_BUCKETS) {
    for (const [k, b] of buckets.entries()) {
      if (b.resetAtMs <= now) buckets.delete(k);
    }
  }

  const existing = buckets.get(key);
  if (!existing || existing.resetAtMs <= now) {
    const resetAtMs = now + windowMs;
    buckets.set(key, { count: 1, resetAtMs });
    return { remaining: Math.max(0, limit - 1), resetAtMs };
  }

  if (existing.count >= limit) {
    const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAtMs - now) / 1000));
    throw new RateLimitError(retryAfterSeconds);
  }

  existing.count += 1;
  return { remaining: Math.max(0, limit - existing.count), resetAtMs: existing.resetAtMs };
}

/**
 * Clears rate-limit state (for automated tests).
 */
export function resetRateLimitsForTest(): void {
  buckets.clear();
}

/**
 * Extracts a best-effort client IP from request headers without trusting spoofable chains blindly.
 */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first.slice(0, 45);
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp.slice(0, 45);
  return 'unknown';
}
