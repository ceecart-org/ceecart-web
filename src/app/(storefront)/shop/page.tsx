import type { Metadata } from 'next';
import {
  getCachedProductList,
  getCachedUnder299Check,
  getCachedVisibleCategories,
} from '@/lib/services/storefront-cache';
import type { ProductSortOption } from '@/lib/services/storefront-service';
import { CatalogBrowser } from '@/components/storefront/CatalogBrowser';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Shop All Products',
  description: 'Browse all products, categories, and everyday essentials on CeeCart Megastore.',
};

interface ShopPageProps {
  searchParams: Promise<{
    category?: string;
    q?: string;
    maxPricePaise?: string;
    deals?: string;
    sort?: string;
  }>;
}

export default async function ShopPage({ searchParams }: ShopPageProps) {
  const params = await searchParams;
  const maxPricePaise = params.maxPricePaise ? Number(params.maxPricePaise) : undefined;
  const sort =
    params.sort === 'price_asc' || params.sort === 'price_desc' || params.sort === 'discount'
      ? (params.sort as ProductSortOption)
      : 'default';

  const [categories, productsRes, under299Res] = await Promise.all([
    getCachedVisibleCategories().catch(() => []),
    getCachedProductList(
      params.category,
      params.q,
      Number.isFinite(maxPricePaise) ? maxPricePaise : undefined,
      params.deals === 'true',
      sort,
      200,
    ).catch(() => ({ items: [], total: 0, page: 1, limit: 200 })),
    getCachedUnder299Check().catch(() => ({
      items: [],
      total: 0,
      page: 1,
      limit: 1,
    })),
  ]);

  let heading = 'Shop all products';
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
        filterDrawerMode
      />
    </main>
  );
}
