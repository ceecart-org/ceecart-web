import type { Metadata } from 'next';
import Link from 'next/link';
import { Package } from 'lucide-react';
import {
  getCachedCategoryBySlug,
  getCachedProductList,
  getCachedVisibleCategories,
} from '@/lib/services/storefront-cache';
import type { ProductSortOption } from '@/lib/services/storefront-service';
import { CategoryFilterSidebar } from '@/components/storefront/CategoryFilterSidebar';
import { ProductCard } from '@/components/storefront/ProductCard';

export const dynamic = 'force-dynamic';

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ sub?: string; sort?: string }>;
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const cat = await getCachedCategoryBySlug(slug).catch(() => null);
  return {
    title: cat ? cat.name : 'Category',
    description: cat?.description ?? `Browse ${cat?.name ?? slug} products on CeeCart Megastore.`,
  };
}

export default async function CategoryPage({ params, searchParams }: CategoryPageProps) {
  const { slug } = await params;
  const query = await searchParams;
  const sort: ProductSortOption =
    query.sort === 'price_asc' || query.sort === 'price_desc' || query.sort === 'discount'
      ? query.sort
      : 'default';

  const [visitedCategory, allCategories] = await Promise.all([
    getCachedCategoryBySlug(slug).catch(() => null),
    getCachedVisibleCategories().catch(() => []),
  ]);

  // If the user navigated directly to a subcategory slug, anchor the sidebar to its parent category
  const parentCategory =
    visitedCategory && visitedCategory.parentId !== null
      ? allCategories.find((c) => c.id === visitedCategory.parentId) ?? visitedCategory
      : visitedCategory;

  const activeSubSlug =
    query.sub ?? (visitedCategory && visitedCategory.parentId !== null ? visitedCategory.slug : '');

  const subcategories = parentCategory
    ? allCategories.filter((c) => c.parentId === parentCategory.id)
    : [];

  const filterSlug = activeSubSlug || parentCategory?.slug || slug;

  const productsRes = await getCachedProductList(
    filterSlug,
    undefined,
    undefined,
    false,
    sort,
    48,
  ).catch(() => ({ items: [], total: 0, page: 1, limit: 48 }));

  const parentTitle = parentCategory?.name ?? slug.replace(/-/g, ' ');
  const activeSub = subcategories.find((s) => s.slug === activeSubSlug);
  const heading = activeSub ? activeSub.name : parentTitle;

  const buildUrl = (nextSub: string, nextSort: ProductSortOption) => {
    const sp = new URLSearchParams();
    if (nextSub) sp.set('sub', nextSub);
    if (nextSort !== 'default') sp.set('sort', nextSort);
    const qs = sp.toString();
    const base = `/categories/${parentCategory?.slug ?? slug}`;
    return qs ? `${base}?${qs}` : base;
  };

  return (
    <main className="wrap" style={{ paddingTop: '20px', paddingBottom: '28px' }}>
      <nav aria-label="Breadcrumb" style={{ fontSize: '13px', color: 'var(--muted)', marginBottom: '14px' }}>
        <Link href="/">Home</Link> / <Link href="/categories">Categories</Link> /{' '}
        {activeSub ? (
          <>
            <Link href={buildUrl('', sort)}>{parentTitle}</Link> /{' '}
            <span style={{ color: 'var(--ink)', fontWeight: 600 }}>{activeSub.name}</span>
          </>
        ) : (
          <span style={{ color: 'var(--ink)', fontWeight: 600 }}>{parentTitle}</span>
        )}
      </nav>

      <div className="cc-catpage-layout">
        <CategoryFilterSidebar
          parentSlug={parentCategory?.slug ?? slug}
          parentTitle={parentTitle}
          subcategories={subcategories}
          activeSubSlug={activeSubSlug}
          sort={sort}
        />

        <section>
          <div className="cc-section-head" style={{ marginBottom: '16px' }}>
            <div>
              <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 800 }}>{heading}</h1>
              {parentCategory?.description ? (
                <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: '14px' }}>
                  {parentCategory.description}
                </p>
              ) : (
                <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: '14px' }}>
                  {productsRes.items.length} product{productsRes.items.length === 1 ? '' : 's'} found
                </p>
              )}
            </div>
          </div>

          {productsRes.items.length === 0 ? (
            <div className="cc-empty">
              <Package size={36} color="var(--green)" style={{ margin: '0 auto' }} />
              <h3>No products in this filter</h3>
              <p>Try selecting another subcategory or browse all items in {parentTitle}.</p>
            </div>
          ) : (
            <div className="cc-catpage-products">
              {productsRes.items.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
