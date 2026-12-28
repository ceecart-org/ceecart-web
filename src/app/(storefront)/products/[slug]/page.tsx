import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  getCachedProductDetail,
  getCachedProductList,
} from '@/lib/services/storefront-cache';
import { getActiveProductReviews } from '@/lib/services/review-service';
import { ProductDetailClient } from '@/components/storefront/ProductDetailClient';
import { ProductCard } from '@/components/storefront/ProductCard';

export const dynamic = 'force-dynamic';

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getCachedProductDetail(slug).catch(() => null);
  if (!product) {
    return { title: 'Product not found' };
  }
  return {
    title: product.seoTitle ?? product.name,
    description: product.seoDescription ?? product.description.slice(0, 160),
  };
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await getCachedProductDetail(slug).catch(() => null);
  if (!product) {
    notFound();
  }

  const [relatedRes, reviews] = await Promise.all([
    getCachedProductList(
      product.categorySlug,
      undefined,
      undefined,
      false,
      'default',
      6,
    ).catch(() => ({ items: [], total: 0, page: 1, limit: 6 })),
    getActiveProductReviews(product.id).catch(() => []),
  ]);

  const related = relatedRes.items.filter((p) => p.id !== product.id).slice(0, 6);

  return (
    <main className="wrap" style={{ paddingTop: '24px' }}>
      <ProductDetailClient product={product} reviews={reviews} />

      {related.length > 0 ? (
        <section className="cc-section">
          <div className="cc-section-head">
            <div>
              <h2>More in {product.categoryName}</h2>
              <p>Explore similar products from this collection.</p>
            </div>
            <Link className="cc-linkbtn" href={`/categories/${product.categorySlug}`}>
              View all →
            </Link>
          </div>
          <div className="cc-products">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}
