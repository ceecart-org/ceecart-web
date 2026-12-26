import {
  getVisibleCategories,
  listPublicProducts,
  type ProductSortOption,
} from '@/lib/services/storefront-service';
import { CatalogBrowser } from '@/components/storefront/CatalogBrowser';

export const dynamic = 'force-dynamic';

interface ProductsPageProps {
  searchParams: Promise<{
    category?: string;
    q?: string;
    maxPricePaise?: string;
    deals?: string;
    sort?: string;
  }>;
}

export default async function ProductsPage({ searchParams }: ProductsPageProps) {
  const params = await searchParams;
  const maxPricePaise = params.maxPricePaise ? Number(params.maxPricePaise) : undefined;
  const sort =
    params.sort === 'price_asc' || params.sort === 'price_desc' || params.sort === 'discount'
      ? (params.sort as ProductSortOption)
      : 'default';

  const [categories, productsRes, under299Res] = await Promise.all([
    getVisibleCategories().catch(() => []),
    listPublicProducts({
      categorySlug: params.category,
      query: params.q,
      maxPricePaise: Number.isFinite(maxPricePaise) ? maxPricePaise : undefined,
      dealsOnly: params.deals === 'true',
      sort,
      limit: 48,
    }).catch(() => ({ items: [], total: 0, page: 1, limit: 48 })),
    listPublicProducts({ maxPricePaise: 29900, limit: 1 }).catch(() => ({
      items: [],
      total: 0,
      page: 1,
      limit: 1,
    })),
  ]);

  let heading = 'All products';
  if (params.deals === 'true') heading = 'Special offers';
  else if (maxPricePaise === 29900) heading = 'Everyday finds under ₹299';
  else if (params.q) heading = `Search results for “${params.q}”`;

  return (
    <main className="wrap" style={{ paddingTop: '12px' }}>
      <CatalogBrowser
        initialProducts={productsRes.items}
        categories={categories}
        hasUnder299={under299Res.total > 0}
        heading={heading}
        initialCategorySlug={params.category ?? (maxPricePaise === 29900 ? 'under-299' : 'all')}
        initialSort={sort}
      />
    </main>
  );
}
