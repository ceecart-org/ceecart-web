import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import {
  buildSessionCookieOptions,
  CUSTOMER_SESSION_COOKIE,
  revokeSessionByToken,
} from '@/lib/security/session';
import { toErrorResponse } from '@/lib/utils/errors';

export async function POST(request: Request) {
  try {
    verifyCsrfOrigin(request);
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(CUSTOMER_SESSION_COOKIE)?.value;
    if (rawToken) {
      await revokeSessionByToken(rawToken, 'customer');
    }

    const response = NextResponse.json({ ok: true }, { status: 200 });
    response.cookies.set(
      CUSTOMER_SESSION_COOKIE,
      '',
      buildSessionCookieOptions('customer', new Date(0)),
    );
    return response;
  } catch (error) {
    return toErrorResponse(error);
  }
}
