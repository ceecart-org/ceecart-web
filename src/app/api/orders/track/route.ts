import { NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';
import { trackGuestOrder } from '@/lib/services/guest-tracking-service';
import { toErrorResponse } from '@/lib/utils/errors';
import { parseJsonBody } from '@/lib/utils/validation';
import { GuestTrackOrderSchema } from '@/lib/validators/auth';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    checkRateLimit({ key: `guest:track:${ip}`, limit: 20, windowMs: 15 * 60 * 1000 });

    const body = await parseJsonBody(request, GuestTrackOrderSchema);
    const tracking = await trackGuestOrder(body.orderNumber, body.token);

    return NextResponse.json({ ok: true, data: tracking }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
