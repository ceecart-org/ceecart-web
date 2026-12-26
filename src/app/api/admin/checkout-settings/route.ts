import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import { requireAdmin } from '@/lib/security/rbac';
import {
  getCheckoutConfig,
  saveCheckoutConfig,
} from '@/lib/services/checkout-settings-service';
import { recordAuditLog } from '@/lib/services/audit-service';
import { toErrorResponse } from '@/lib/utils/errors';

const UpdateCheckoutConfigSchema = z.object({
  codEnabled: z.boolean(),
  mandatoryAdvanceEnabled: z.boolean(),
  advanceType: z.enum(['percentage', 'fixed']),
  advanceValue: z.coerce.number().int().min(0).max(100000),
  minOrderRupees: z.coerce.number().min(0).max(1000000),
  maxOrderRupees: z.coerce.number().min(0).max(1000000).nullable().optional(),
  shippingEnabled: z.boolean(),
  flatRateRupees: z.coerce.number().min(0).max(100000),
  freeShippingThresholdRupees: z.coerce.number().min(0).max(1000000),
  estimatedDaysText: z.string().trim().min(2).max(80),
});

export async function GET() {
  try {
    await requireAdmin();
    const config = await getCheckoutConfig();
    return NextResponse.json({ ok: true, data: config }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PUT(request: Request) {
  try {
    verifyCsrfOrigin(request);
    const admin = await requireAdmin();
    const body = UpdateCheckoutConfigSchema.parse(await request.json());

    if (body.advanceType === 'percentage' && body.advanceValue > 100) {
      return NextResponse.json(
        { ok: false, error: { message: 'Advance percentage cannot exceed 100%.' } },
        { status: 400 },
      );
    }

    const updated = await saveCheckoutConfig({
      ...body,
      maxOrderRupees: body.maxOrderRupees ?? null,
    });

    await recordAuditLog({
      actorType: 'admin',
      actorId: admin.id,
      action: 'checkout_cod_settings_updated',
      entityType: 'cod_settings',
      entityId: '1',
      metadata: body,
    });

    return NextResponse.json({ ok: true, data: updated }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
