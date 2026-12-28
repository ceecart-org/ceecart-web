import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import { requireAdmin } from '@/lib/security/rbac';
import { createAdminProduct, listAdminProducts } from '@/lib/services/admin-service';
import { toErrorResponse } from '@/lib/utils/errors';

const CreateProductSchema = z.object({
  categoryId: z.coerce.number().int().positive(),
  subcategoryId: z.coerce.number().int().positive().optional().nullable(),
  name: z.string().trim().min(2).max(200),
  slug: z.string().trim().min(2).max(220),
  sku: z.string().trim().max(80).optional(),
  description: z.string().trim().min(1).max(10000),
  priceRupees: z.coerce.number().positive(),
  mrpRupees: z.coerce.number().positive(),
  stock: z.coerce.number().int().min(0),
  weightGrams: z.coerce.number().int().positive().optional().nullable(),
  metaTitle: z.string().trim().max(160).optional().nullable(),
  metaDescription: z.string().trim().max(320).optional().nullable(),
  imagePublicId: z.string().trim().max(255).optional().nullable(),
  isActive: z.boolean().default(true),
  reviewerName: z.string().trim().max(120).optional().nullable(),
  reviewRating: z.coerce.number().int().min(1).max(5).optional().nullable(),
  reviewText: z.string().trim().max(2000).optional().nullable(),
  reviewActive: z.boolean().default(true),
});

export async function GET() {
  try {
    await requireAdmin('products:read');
    const items = await listAdminProducts();
    return NextResponse.json({ ok: true, data: items }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    verifyCsrfOrigin(request);
    const admin = await requireAdmin('products:write');
    const body = CreateProductSchema.parse(await request.json());
    const id = await createAdminProduct(admin.id, body);
    return NextResponse.json({ ok: true, data: { id } }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
