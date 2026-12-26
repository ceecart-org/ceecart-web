import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';
import { submitContactEnquiry } from '@/lib/services/newsletter-service';
import { toErrorResponse } from '@/lib/utils/errors';

const ContactSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name').max(120),
  email: z.string().trim().email('Please enter a valid email address').max(255),
  subject: z.string().trim().min(2).max(120),
  message: z.string().trim().min(10, 'Please provide a brief message (min 10 characters)').max(2000),
});

export async function POST(request: Request) {
  try {
    verifyCsrfOrigin(request);
    const ip = getClientIp(request);
    checkRateLimit({ key: `contact:${ip}`, limit: 5, windowMs: 10 * 60 * 1000 });

    const parsed = ContactSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: parsed.error.issues[0]?.message ?? 'Invalid contact form submission',
          },
        },
        { status: 400 },
      );
    }

    const result = await submitContactEnquiry(parsed.data);
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: { code: 'DELIVERY_UNAVAILABLE', message: result.message } },
        { status: 503 },
      );
    }

    return NextResponse.json({ ok: true, message: result.message }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
