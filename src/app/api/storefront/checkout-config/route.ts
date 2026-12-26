import { NextResponse } from 'next/server';
import { getCheckoutConfig } from '@/lib/services/checkout-settings-service';
import { toErrorResponse } from '@/lib/utils/errors';

export async function GET() {
  try {
    const config = await getCheckoutConfig();
    return NextResponse.json({ ok: true, data: config }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
