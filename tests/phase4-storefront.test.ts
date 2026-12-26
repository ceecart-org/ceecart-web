import { describe, expect, it, vi, beforeEach } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: () => undefined,
  }),
}));

const mockQueryOne = vi.fn();
const mockQueryRows = vi.fn();
const mockExecuteWrite = vi.fn();
const mockWithTransaction = vi.fn();
const mockGetSessionFromCookies = vi.fn();

vi.mock('@/lib/db/query', () => ({
  queryOne: (...args: unknown[]) => mockQueryOne(...args),
  queryRows: (...args: unknown[]) => mockQueryRows(...args),
  executeWrite: (...args: unknown[]) => mockExecuteWrite(...args),
  buildPagination: (p = 1, l = 20) => ({ page: p, limit: l, offset: (p - 1) * l }),
}));

vi.mock('@/lib/db/transaction', () => ({
  withTransaction: (fn: (tx: unknown) => Promise<unknown>) => mockWithTransaction(fn),
}));

vi.mock('@/lib/integrations/brevo', () => ({
  getBrevoConfig: () => ({ configured: false, senderEmail: null, senderName: 'CeeCart' }),
  enqueueAndSendTransactionalEmail: vi.fn().mockResolvedValue({ queued: true, sent: false }),
}));

vi.mock('@/lib/security/session', () => ({
  getSessionFromCookies: (...args: unknown[]) => mockGetSessionFromCookies(...args),
}));

import { subscribeToNewsletter } from '@/lib/services/newsletter-service';
import { mergeGuestCartIntoCustomer } from '@/lib/services/cart-wishlist-service';
import { resetRateLimitsForTest } from '@/lib/security/rate-limit';
import { GET as cartGet, POST as cartPost } from '@/app/api/storefront/cart/route';
import { POST as wishlistPost } from '@/app/api/storefront/wishlist/route';

describe('Phase 4: Storefront Newsletter & Validation', () => {
  beforeEach(() => {
    mockQueryOne.mockReset();
    mockExecuteWrite.mockReset();
  });

  it('rejects duplicate newsletter subscriptions already recorded in TiDB', async () => {
    mockQueryOne.mockResolvedValueOnce({ id: 1, status: 'subscribed' });
    const result = await subscribeToNewsletter('Test@Example.com');
    expect(result.ok).toBe(false);
    expect(result.code).toBe('DUPLICATE');
    expect(mockExecuteWrite).not.toHaveBeenCalled();
  });

  it('refuses to fake newsletter success when Brevo is not configured', async () => {
    mockQueryOne.mockResolvedValueOnce(null);
    const result = await subscribeToNewsletter('new@example.com');
    expect(result.ok).toBe(false);
    expect(result.code).toBe('SERVICE_UNAVAILABLE');
    expect(mockExecuteWrite).not.toHaveBeenCalled();
  });
});

describe('Phase 4B: Guest-to-Customer Cart Merge', () => {
  beforeEach(() => {
    mockQueryOne.mockReset();
    mockQueryRows.mockReset();
    mockExecuteWrite.mockReset();
    mockWithTransaction.mockImplementation(async (fn) => fn({ tx: true }));
  });

  it('rejects invalid guest tokens or unauthorized userIds without DB writes', async () => {
    const res1 = await mergeGuestCartIntoCustomer('short', 10);
    const res2 = await mergeGuestCartIntoCustomer('a'.repeat(64), 0);
    expect(res1).toEqual({ mergedItems: 0, skippedItems: 0 });
    expect(res2).toEqual({ mergedItems: 0, skippedItems: 0 });
    expect(mockWithTransaction).not.toHaveBeenCalled();
  });

  it('merges valid items & variants, caps stock, and skips unavailable products', async () => {
    const guestToken = 'g'.repeat(64);
    mockQueryOne
      .mockResolvedValueOnce({ id: 101 }) // guestCart
      .mockResolvedValueOnce({ id: 202 }) // customerCart
      .mockResolvedValueOnce({ id: 501, quantity: 3 }) // existing line for product 1
      .mockResolvedValueOnce(null); // no existing line for product 2

    mockQueryRows.mockResolvedValueOnce([
      // Valid simple product (availableStock = 5, existing = 3, guest qty = 3 -> capped to 5)
      {
        product_id: 1,
        variant_id: null,
        quantity: 3,
        product_active: 1,
        product_deleted: null,
        has_variants: 0,
        product_price: 399,
        product_stock: 5,
        variant_active: null,
        variant_deleted: null,
        variant_price: null,
        variant_stock: null,
      },
      // Valid variant product (availableStock = 2, qty = 4 -> capped to 2)
      {
        product_id: 2,
        variant_id: 22,
        quantity: 4,
        product_active: 1,
        product_deleted: null,
        has_variants: 1,
        product_price: 499,
        product_stock: 10,
        variant_active: 1,
        variant_deleted: null,
        variant_price: 549,
        variant_stock: 2,
      },
      // Inactive product -> skipped
      {
        product_id: 3,
        variant_id: null,
        quantity: 1,
        product_active: 0,
        product_deleted: null,
        has_variants: 0,
        product_price: 199,
        product_stock: 5,
        variant_active: null,
        variant_deleted: null,
        variant_price: null,
        variant_stock: null,
      },
    ]);

    mockExecuteWrite.mockResolvedValue({ insertId: 1, affectedRows: 1 });

    const result = await mergeGuestCartIntoCustomer(guestToken, 55);
    expect(result).toEqual({ mergedItems: 2, skippedItems: 1 });

    // 1 update + 1 insert + 1 guest cart delete = 3 write statements inside transaction
    expect(mockExecuteWrite).toHaveBeenCalledTimes(3);
    expect(mockExecuteWrite.mock.calls[0]?.[1]).toEqual([5, 501, 202]);
    expect(mockExecuteWrite.mock.calls[1]?.[1]).toEqual([202, 2, 22, 2, 549]);
    expect(mockExecuteWrite.mock.calls[2]?.[1]).toEqual([101]);
  });
});

describe('Phase 4B: Cart & Wishlist Rate Limiting', () => {
  beforeEach(() => {
    resetRateLimitsForTest();
    mockGetSessionFromCookies.mockReset();
    mockQueryOne.mockResolvedValue(null);
  });

  it('rate-limits excessive /api/storefront/cart write requests with HTTP 429', async () => {
    for (let i = 0; i < 60; i++) {
      const req = new Request('http://localhost:3000/api/storefront/cart', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'x-forwarded-for': '203.0.113.10',
        },
        body: JSON.stringify({ productId: 999999, quantity: 1 }),
      });
      await cartPost(req);
    }

    const blockedReq = new Request('http://localhost:3000/api/storefront/cart', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'x-forwarded-for': '203.0.113.10',
      },
      body: JSON.stringify({ productId: 999999, quantity: 1 }),
    });
    const res = await cartPost(blockedReq);
    expect(res.status).toBe(429);
  });

  it('rate-limits excessive /api/storefront/cart read requests with HTTP 429', async () => {
    for (let i = 0; i < 120; i++) {
      const req = new Request('http://localhost:3000/api/storefront/cart', {
        method: 'GET',
        headers: { 'x-forwarded-for': '203.0.113.11' },
      });
      await cartGet(req);
    }

    const blocked = await cartGet(
      new Request('http://localhost:3000/api/storefront/cart', {
        method: 'GET',
        headers: { 'x-forwarded-for': '203.0.113.11' },
      }),
    );
    expect(blocked.status).toBe(429);
  });

  it('rate-limits excessive /api/storefront/wishlist requests with HTTP 429', async () => {
    mockGetSessionFromCookies.mockResolvedValue(null);
    for (let i = 0; i < 30; i++) {
      const req = new Request('http://localhost:3000/api/storefront/wishlist', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'x-forwarded-for': '203.0.113.12',
        },
        body: JSON.stringify({ productId: 1 }),
      });
      const r = await wishlistPost(req);
      expect(r.status).toBe(401);
    }

    const blocked = await wishlistPost(
      new Request('http://localhost:3000/api/storefront/wishlist', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'x-forwarded-for': '203.0.113.12',
        },
        body: JSON.stringify({ productId: 1 }),
      }),
    );
    expect(blocked.status).toBe(429);
  });
});
