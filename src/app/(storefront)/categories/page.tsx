import type { Metadata } from 'next';
import { getCachedVisibleCategories } from '@/lib/services/storefront-cache';
import { CategoriesDirectoryClient } from '@/components/storefront/CategoriesDirectoryClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Shop by Category',
  description: 'Explore all departments and curated product categories on CeeCart Megastore.',
};

export default async function CategoriesPage() {
  const categories = await getCachedVisibleCategories().catch(() => []);
  const mainCategories = categories.filter((c) => c.parentId === null);

  return (
    <main className="wrap" style={{ paddingTop: '20px', paddingBottom: '28px' }}>
      <CategoriesDirectoryClient categories={mainCategories} />
    </main>
  );
}
