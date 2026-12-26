import { NextResponse } from 'next/server';
import { requireCustomer } from '@/lib/security/rbac';
import { toErrorResponse } from '@/lib/utils/errors';

export async function GET() {
  try {
    const customer = await requireCustomer();
    return NextResponse.json({ ok: true, data: customer }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
