import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';
import {
  ADMIN_SESSION_COOKIE,
  buildSessionCookieOptions,
} from '@/lib/security/session';
import { loginAdmin } from '@/lib/services/auth-service';
import { toErrorResponse } from '@/lib/utils/errors';
import { parseJsonBody } from '@/lib/utils/validation';
import { LoginSchema } from '@/lib/validators/auth';

export async function POST(request: Request) {
  try {
    verifyCsrfOrigin(request);
    const ip = getClientIp(request);
    checkRateLimit({ key: `admin:login:ip:${ip}`, limit: 10, windowMs: 15 * 60 * 1000 });

    const body = await parseJsonBody(request, LoginSchema);
    checkRateLimit({ key: `admin:login:email:${body.email}`, limit: 5, windowMs: 15 * 60 * 1000 });

    const cookieStore = await cookies();
    const previousToken = cookieStore.get(ADMIN_SESSION_COOKIE)?.value ?? null;

    const { admin, session } = await loginAdmin({
      email: body.email,
      password: body.password,
      ipAddress: ip,
      userAgent: request.headers.get('user-agent'),
      previousToken,
    });

    const response = NextResponse.json({ ok: true, data: admin }, { status: 200 });
    response.cookies.set(
      ADMIN_SESSION_COOKIE,
      session.rawToken,
      buildSessionCookieOptions('admin', session.expiresAt),
    );
    return response;
  } catch (error) {
    return toErrorResponse(error);
  }
}
