import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import { requireAdmin } from '@/lib/security/rbac';
import { deleteAdminCategory, updateAdminCategory } from '@/lib/services/admin-service';
import { toErrorResponse } from '@/lib/utils/errors';

const PatchSchema = z.object({
  parentId: z.coerce.number().int().positive().optional().nullable(),
  name: z.string().trim().min(2).max(120).optional(),
  slug: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(2000).optional().nullable(),
  imagePublicId: z.string().trim().max(255).optional().nullable(),
  displayOrder: z.coerce.number().int().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    verifyCsrfOrigin(request);
    const admin = await requireAdmin('categories:write');
    const { id } = await context.params;
    const categoryId = z.coerce.number().int().positive().parse(id);
    const body = PatchSchema.parse(await request.json());
    await updateAdminCategory(admin.id, categoryId, body);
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
    const admin = await requireAdmin('categories:write');
    const { id } = await context.params;
    const categoryId = z.coerce.number().int().positive().parse(id);
    await deleteAdminCategory(admin.id, categoryId);
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
