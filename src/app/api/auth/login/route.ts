import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';
import {
  buildSessionCookieOptions,
  CUSTOMER_SESSION_COOKIE,
} from '@/lib/security/session';
import { loginCustomer } from '@/lib/services/auth-service';
import {
  GUEST_CART_COOKIE,
  mergeGuestCartIntoCustomer,
} from '@/lib/services/cart-wishlist-service';
import { toErrorResponse } from '@/lib/utils/errors';
import { parseJsonBody } from '@/lib/utils/validation';
import { LoginSchema } from '@/lib/validators/auth';

export async function POST(request: Request) {
  try {
    verifyCsrfOrigin(request);
    const ip = getClientIp(request);
    checkRateLimit({ key: `auth:login:ip:${ip}`, limit: 15, windowMs: 15 * 60 * 1000 });

    const body = await parseJsonBody(request, LoginSchema);
    checkRateLimit({ key: `auth:login:email:${body.email}`, limit: 10, windowMs: 15 * 60 * 1000 });

    const cookieStore = await cookies();
    const previousToken = cookieStore.get(CUSTOMER_SESSION_COOKIE)?.value ?? null;
    const guestCartToken = cookieStore.get(GUEST_CART_COOKIE)?.value ?? null;

    const { user, session } = await loginCustomer({
      email: body.email,
      password: body.password,
      ipAddress: ip,
      userAgent: request.headers.get('user-agent'),
      previousToken,
    });

    if (guestCartToken && guestCartToken.length >= 32) {
      await mergeGuestCartIntoCustomer(guestCartToken, user.id);
    }

    const response = NextResponse.json({ ok: true, data: user }, { status: 200 });
    response.cookies.set(
      CUSTOMER_SESSION_COOKIE,
      session.rawToken,
      buildSessionCookieOptions('customer', session.expiresAt),
    );
    if (guestCartToken) {
      response.cookies.delete(GUEST_CART_COOKIE);
    }
    return response;
  } catch (error) {
    return toErrorResponse(error);
  }
}
