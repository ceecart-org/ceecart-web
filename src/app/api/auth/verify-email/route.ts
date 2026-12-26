import { NextResponse } from 'next/server';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';
import { verifyCustomerEmail } from '@/lib/services/auth-service';
import { toErrorResponse } from '@/lib/utils/errors';
import { parseJsonBody } from '@/lib/utils/validation';
import { VerifyEmailSchema } from '@/lib/validators/auth';

export async function POST(request: Request) {
  try {
    verifyCsrfOrigin(request);
    const ip = getClientIp(request);
    checkRateLimit({ key: `auth:verify:${ip}`, limit: 15, windowMs: 15 * 60 * 1000 });

    const body = await parseJsonBody(request, VerifyEmailSchema);
    const result = await verifyCustomerEmail(body.token);

    return NextResponse.json({ ok: true, data: result }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
