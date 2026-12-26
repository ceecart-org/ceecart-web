import { NextResponse } from 'next/server';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';
import { registerCustomer } from '@/lib/services/auth-service';
import { toErrorResponse } from '@/lib/utils/errors';
import { parseJsonBody } from '@/lib/utils/validation';
import { RegisterCustomerSchema } from '@/lib/validators/auth';

export async function POST(request: Request) {
  try {
    verifyCsrfOrigin(request);
    const ip = getClientIp(request);
    checkRateLimit({ key: `auth:register:${ip}`, limit: 5, windowMs: 15 * 60 * 1000 });

    const body = await parseJsonBody(request, RegisterCustomerSchema);
    const user = await registerCustomer(body);

    return NextResponse.json({ ok: true, data: user }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
