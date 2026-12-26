import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import { requireAdmin } from '@/lib/security/rbac';
import { deleteAdminBanner, updateAdminBanner } from '@/lib/services/admin-service';
import { toErrorResponse } from '@/lib/utils/errors';

const PatchSchema = z.object({
  heading: z.string().trim().max(200).optional().nullable(),
  description: z.string().trim().max(500).optional().nullable(),
  buttonText: z.string().trim().max(60).optional().nullable(),
  buttonUrl: z.string().trim().max(500).optional().nullable(),
  desktopPublicId: z.string().trim().min(1).max(255).optional(),
  sortOrder: z.coerce.number().int().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    verifyCsrfOrigin(request);
    const admin = await requireAdmin('banners:write');
    const { id } = await context.params;
    const bannerId = z.coerce.number().int().positive().parse(id);
    const body = PatchSchema.parse(await request.json());
    await updateAdminBanner(admin.id, bannerId, body);
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    verifyCsrfOrigin(request);
    const admin = await requireAdmin('banners:write');
    const { id } = await context.params;
    const bannerId = z.coerce.number().int().positive().parse(id);
    await deleteAdminBanner(admin.id, bannerId);
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
