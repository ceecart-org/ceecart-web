import { NextResponse } from 'next/server';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';
import {
  requestCustomerPasswordReset,
  requestCustomerPasswordResetOtp,
} from '@/lib/services/auth-service';
import { toErrorResponse } from '@/lib/utils/errors';
import { parseJsonBody } from '@/lib/utils/validation';
import { ForgotPasswordSchema } from '@/lib/validators/auth';

export async function POST(request: Request) {
  try {
    verifyCsrfOrigin(request);
    const ip = getClientIp(request);
    checkRateLimit({ key: `auth:forgot:${ip}`, limit: 5, windowMs: 15 * 60 * 1000 });

    const body = await parseJsonBody(request, ForgotPasswordSchema);
    if (body.mode === 'otp') {
      await requestCustomerPasswordResetOtp(body.email);
      return NextResponse.json(
        {
          ok: true,
          message: 'If an account exists for that email, a 6-digit OTP has been sent via Brevo.',
        },
        { status: 200 },
      );
    }

    await requestCustomerPasswordReset(body.email);

    return NextResponse.json(
      { ok: true, message: 'If an account exists for that email, a reset link has been sent.' },
      { status: 200 },
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}
