import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/security/rbac';
import { toErrorResponse } from '@/lib/utils/errors';

export async function GET() {
  try {
    const admin = await requireAdmin();
    return NextResponse.json({ ok: true, data: admin }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
