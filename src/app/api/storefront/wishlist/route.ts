import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';
import { getSessionFromCookies } from '@/lib/security/session';
import { getWishlist, toggleWishlistItem } from '@/lib/services/cart-wishlist-service';
import { toErrorResponse } from '@/lib/utils/errors';

const ToggleSchema = z.object({
  productId: z.number().int().positive(),
});

export async function GET(request: Request) {
  try {
    const ip = getClientIp(request);
    checkRateLimit({ key: `storefront:wishlist:read:${ip}`, limit: 120, windowMs: 60 * 1000 });

    const session = await getSessionFromCookies('customer');
    if (!session) {
      return NextResponse.json(
        { ok: true, data: { authenticated: false, items: [] } },
        { status: 200 },
      );
    }
    const items = await getWishlist(session.subjectId);
    return NextResponse.json(
      { ok: true, data: { authenticated: true, items } },
      { status: 200 },
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    verifyCsrfOrigin(request);
    const ip = getClientIp(request);
    const session = await getSessionFromCookies('customer');
    if (!session) {
      checkRateLimit({ key: `storefront:wishlist:unauth:${ip}`, limit: 30, windowMs: 60 * 1000 });
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: 'AUTH_REQUIRED',
            message: 'Please sign in to save items to your account wishlist.',
          },
        },
        { status: 401 },
      );
    }
    checkRateLimit({
      key: `storefront:wishlist:write:${ip}:${session.subjectId}`,
      limit: 60,
      windowMs: 60 * 1000,
    });

    const body = ToggleSchema.parse(await request.json());
    const result = await toggleWishlistItem(session.subjectId, body.productId);
    return NextResponse.json({ ok: true, data: result }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
