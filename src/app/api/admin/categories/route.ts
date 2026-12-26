import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import { requireAdmin } from '@/lib/security/rbac';
import { createAdminCategory, listAdminCategories } from '@/lib/services/admin-service';
import { toErrorResponse } from '@/lib/utils/errors';

const CreateCategorySchema = z.object({
  parentId: z.coerce.number().int().positive().optional().nullable(),
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).optional().nullable(),
  imagePublicId: z.string().trim().max(255).optional().nullable(),
  displayOrder: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
});

export async function GET() {
  try {
    await requireAdmin('products:read');
    const items = await listAdminCategories();
    return NextResponse.json({ ok: true, data: items }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    verifyCsrfOrigin(request);
    const admin = await requireAdmin('categories:write');
    const body = CreateCategorySchema.parse(await request.json());
    const id = await createAdminCategory(admin.id, body);
    return NextResponse.json({ ok: true, data: { id } }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
