import { vi, describe, it, expect, beforeEach } from 'vitest';

vi.mock('server-only', () => ({}));

import { hashPassword, verifyPassword } from '@/lib/security/password';
import { generateSecureToken, hashToken, timingSafeEqualHex } from '@/lib/security/tokens';
import { checkRateLimit, resetRateLimitsForTest } from '@/lib/security/rate-limit';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import { hasPermission } from '@/lib/security/rbac';
import {
  RegisterCustomerSchema,
  LoginSchema,
  ResetPasswordSchema,
  GuestTrackOrderSchema,
} from '@/lib/validators/auth';
import { ForbiddenError, RateLimitError, toErrorResponse } from '@/lib/utils/errors';

describe('Phase 3: Unit Security & Validation Tests', () => {
  beforeEach(() => {
    resetRateLimitsForTest();
  });

  it('hashes and verifies passwords with Argon2id', async () => {
    const hash = await hashPassword('StrongP@ssword123!');
    expect(hash).toMatch(/^\$argon2id\$/);
    expect(await verifyPassword(hash, 'StrongP@ssword123!')).toBe(true);
    expect(await verifyPassword(hash, 'WrongPassword')).toBe(false);
    expect(await verifyPassword('invalid-hash', 'StrongP@ssword123!')).toBe(false);
  });

  it('generates 256-bit random tokens and hashes them deterministically', () => {
    const t1 = generateSecureToken(32);
    const t2 = generateSecureToken(32);
    expect(t1).toHaveLength(64);
    expect(t1).not.toBe(t2);
    const h1 = hashToken(t1);
    expect(h1).toHaveLength(64);
    expect(timingSafeEqualHex(h1, hashToken(t1))).toBe(true);
    expect(timingSafeEqualHex(h1, hashToken(t2))).toBe(false);
  });

  it('validates registration, login, password reset, and guest tracking inputs with Zod', () => {
    expect(
      RegisterCustomerSchema.safeParse({
        email: 'User@Example.com',
        password: 'ValidPassword123',
        fullName: 'Test User',
      }).success,
    ).toBe(true);

    expect(
      RegisterCustomerSchema.safeParse({
        email: 'bad-email',
        password: 'short',
        fullName: 'A',
      }).success,
    ).toBe(false);

    expect(LoginSchema.safeParse({ email: 'a@b.com', password: 'secret' }).success).toBe(true);
    expect(ResetPasswordSchema.safeParse({ token: 'too-short', newPassword: 'ValidPassword123' }).success).toBe(false);
    expect(GuestTrackOrderSchema.safeParse({ orderNumber: 'CC-1001', token: 'a'.repeat(64) }).success).toBe(true);
  });

  it('enforces rate limiting and returns 429 with Retry-After header', async () => {
    for (let i = 0; i < 3; i += 1) {
      checkRateLimit({ key: 'test:ip', limit: 3, windowMs: 60_000 });
    }
    let caught: unknown;
    try {
      checkRateLimit({ key: 'test:ip', limit: 3, windowMs: 60_000 });
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(RateLimitError);
    const res = toErrorResponse(caught);
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBeTruthy();
  });

  it('enforces CSRF origin checks on state-changing requests', () => {
    const getReq = new Request('http://localhost:3000/api/auth/me', { method: 'GET' });
    expect(() => verifyCsrfOrigin(getReq)).not.toThrow();

    const sameOriginPost = new Request('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: { origin: 'http://localhost:3000', host: 'localhost:3000' },
    });
    expect(() => verifyCsrfOrigin(sameOriginPost)).not.toThrow();

    const missingOriginPost = new Request('http://localhost:3000/api/auth/login', {
      method: 'POST',
    });
    expect(() => verifyCsrfOrigin(missingOriginPost)).toThrow(ForbiddenError);

    const crossOriginPost = new Request('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: { origin: 'https://evil.example.com', host: 'localhost:3000' },
    });
    expect(() => verifyCsrfOrigin(crossOriginPost)).toThrow(ForbiddenError);
  });

  it('enforces RBAC wildcard and granular permissions', () => {
    expect(hasPermission(['*'], 'orders:override_payment')).toBe(true);
    expect(hasPermission(['orders:read', 'orders:write'], 'orders:read')).toBe(true);
    expect(hasPermission(['orders:read', 'orders:write'], 'orders:refund')).toBe(false);
  });
});
