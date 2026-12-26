import { NextResponse } from 'next/server';
import { z } from 'zod';
import { listPublicProducts, type ProductSortOption } from '@/lib/services/storefront-service';
import { toErrorResponse } from '@/lib/utils/errors';

const QuerySchema = z.object({
  category: z.string().max(160).optional(),
  q: z.string().max(120).optional(),
  maxPricePaise: z.coerce.number().int().positive().optional(),
  deals: z.enum(['true', 'false']).optional(),
  sort: z.enum(['default', 'price_asc', 'price_desc', 'discount']).default('default'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(24),
});

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const parsed = QuerySchema.safeParse({
      category: url.searchParams.get('category') ?? undefined,
      q: url.searchParams.get('q') ?? undefined,
      maxPricePaise: url.searchParams.get('maxPricePaise') ?? undefined,
      deals: url.searchParams.get('deals') ?? undefined,
      sort: url.searchParams.get('sort') ?? 'default',
      page: url.searchParams.get('page') ?? 1,
      limit: url.searchParams.get('limit') ?? 24,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid product filter parameters' } },
        { status: 400 },
      );
    }

    const result = await listPublicProducts({
      categorySlug: parsed.data.category,
      query: parsed.data.q,
      maxPricePaise: parsed.data.maxPricePaise,
      dealsOnly: parsed.data.deals === 'true',
      sort: parsed.data.sort as ProductSortOption,
      page: parsed.data.page,
      limit: parsed.data.limit,
    });

    return NextResponse.json({ ok: true, data: result }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
