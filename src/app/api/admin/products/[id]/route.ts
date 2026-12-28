import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import { requireAdmin } from '@/lib/security/rbac';
import { deleteAdminProduct, updateAdminProduct } from '@/lib/services/admin-service';
import { toErrorResponse } from '@/lib/utils/errors';

const PatchSchema = z.object({
  categoryId: z.coerce.number().int().positive().optional(),
  subcategoryId: z.coerce.number().int().positive().optional().nullable(),
  name: z.string().trim().min(2).max(200).optional(),
  slug: z.string().trim().min(2).max(220).optional(),
  sku: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().min(1).max(10000).optional(),
  isActive: z.boolean().optional(),
  stock: z.coerce.number().int().min(0).optional(),
  priceRupees: z.coerce.number().positive().optional(),
  mrpRupees: z.coerce.number().positive().optional(),
  weightGrams: z.coerce.number().int().positive().optional().nullable(),
  metaTitle: z.string().trim().max(160).optional().nullable(),
  metaDescription: z.string().trim().max(320).optional().nullable(),
  imagePublicId: z.string().trim().max(255).optional().nullable(),
  reviewerName: z.string().trim().max(120).optional().nullable(),
  reviewRating: z.coerce.number().int().min(1).max(5).optional().nullable(),
  reviewText: z.string().trim().max(2000).optional().nullable(),
  reviewActive: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    verifyCsrfOrigin(request);
    const admin = await requireAdmin('products:write');
    const { id } = await context.params;
    const productId = z.coerce.number().int().positive().parse(id);
    const body = PatchSchema.parse(await request.json());
    await updateAdminProduct(admin.id, productId, body);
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
    const admin = await requireAdmin('products:write');
    const { id } = await context.params;
    const productId = z.coerce.number().int().positive().parse(id);
    await deleteAdminProduct(admin.id, productId);
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
