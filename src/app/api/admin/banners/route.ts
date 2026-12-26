import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import { requireAdmin } from '@/lib/security/rbac';
import { createAdminBanner, listAdminBanners } from '@/lib/services/admin-service';
import { toErrorResponse } from '@/lib/utils/errors';

const CreateBannerSchema = z.object({
  heading: z.string().trim().max(200).optional().nullable(),
  description: z.string().trim().max(500).optional().nullable(),
  buttonText: z.string().trim().max(60).optional().nullable(),
  buttonUrl: z.string().trim().max(500).optional().nullable(),
  desktopPublicId: z.string().trim().min(1, 'Banner image is required').max(255),
  sortOrder: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
});

export async function GET() {
  try {
    await requireAdmin('banners:write');
    const items = await listAdminBanners();
    return NextResponse.json({ ok: true, data: items }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    verifyCsrfOrigin(request);
    const admin = await requireAdmin('banners:write');
    const body = CreateBannerSchema.parse(await request.json());
    const id = await createAdminBanner(admin.id, body);
    return NextResponse.json({ ok: true, data: { id } }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
