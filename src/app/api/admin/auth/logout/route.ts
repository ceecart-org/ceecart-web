import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import { getClientIp } from '@/lib/security/rate-limit';
import {
  ADMIN_SESSION_COOKIE,
  buildSessionCookieOptions,
  validateSessionToken,
} from '@/lib/security/session';
import { logoutAdmin } from '@/lib/services/auth-service';
import { toErrorResponse } from '@/lib/utils/errors';

export async function POST(request: Request) {
  try {
    verifyCsrfOrigin(request);
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;

    if (rawToken) {
      const session = await validateSessionToken(rawToken, 'admin');
      await logoutAdmin({
        rawToken,
        adminId: session?.subjectId ?? null,
        ipAddress: getClientIp(request),
      });
    }

    const response = NextResponse.json({ ok: true }, { status: 200 });
    response.cookies.set(
      ADMIN_SESSION_COOKIE,
      '',
      buildSessionCookieOptions('admin', new Date(0)),
    );
    return response;
  } catch (error) {
    return toErrorResponse(error);
  }
}
