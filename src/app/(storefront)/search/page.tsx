import { getVisibleCategories, listPublicProducts } from '@/lib/services/storefront-service';
import { CatalogBrowser } from '@/components/storefront/CatalogBrowser';

export const dynamic = 'force-dynamic';

interface SearchPageProps {
  searchParams: Promise<{ q?: string }>;
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const { q = '' } = await searchParams;
  const [categories, productsRes] = await Promise.all([
    getVisibleCategories().catch(() => []),
    listPublicProducts({ query: q, limit: 48 }).catch(() => ({
      items: [],
      total: 0,
      page: 1,
      limit: 48,
    })),
  ]);

  return (
    <main className="wrap" style={{ paddingTop: '12px' }}>
      <CatalogBrowser
        initialProducts={productsRes.items}
        categories={categories}
        heading={q.trim() ? `Search results for “${q.trim()}”` : 'Search products'}
        showCategoryFilters={false}
      />
    </main>
  );
}
