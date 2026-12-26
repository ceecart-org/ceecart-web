import { NextResponse } from 'next/server';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';
import { resetCustomerPassword } from '@/lib/services/auth-service';
import { toErrorResponse } from '@/lib/utils/errors';
import { parseJsonBody } from '@/lib/utils/validation';
import { ResetPasswordSchema } from '@/lib/validators/auth';

export async function POST(request: Request) {
  try {
    verifyCsrfOrigin(request);
    const ip = getClientIp(request);
    checkRateLimit({ key: `auth:reset:${ip}`, limit: 10, windowMs: 15 * 60 * 1000 });

    const body = await parseJsonBody(request, ResetPasswordSchema);
    await resetCustomerPassword(body.token, body.newPassword);

    return NextResponse.json({ ok: true, message: 'Password updated successfully.' }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
