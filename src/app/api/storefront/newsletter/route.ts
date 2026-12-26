import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';
import { subscribeToNewsletter } from '@/lib/services/newsletter-service';
import { toErrorResponse } from '@/lib/utils/errors';

const NewsletterSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').max(255),
});

export async function POST(request: Request) {
  try {
    verifyCsrfOrigin(request);
    const ip = getClientIp(request);
    checkRateLimit({ key: `newsletter:${ip}`, limit: 10, windowMs: 10 * 60 * 1000 });

    const parsed = NewsletterSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: parsed.error.issues[0]?.message ?? 'Invalid email address',
          },
        },
        { status: 400 },
      );
    }

    const result = await subscribeToNewsletter(parsed.data.email);
    if (!result.ok) {
      const status =
        result.code === 'DUPLICATE' ? 409 : result.code === 'SERVICE_UNAVAILABLE' ? 503 : 502;
      return NextResponse.json(
        { ok: false, error: { code: result.code, message: result.message } },
        { status },
      );
    }

    return NextResponse.json({ ok: true, message: result.message }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
