import { NextResponse } from 'next/server';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import { requireCustomer } from '@/lib/security/rbac';
import { claimVerifiedGuestOrders } from '@/lib/services/auth-service';
import { toErrorResponse } from '@/lib/utils/errors';

export async function POST(request: Request) {
  try {
    verifyCsrfOrigin(request);
    const customer = await requireCustomer();
    const result = await claimVerifiedGuestOrders(customer.id);
    return NextResponse.json({ ok: true, data: result }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
