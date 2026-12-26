import 'server-only';
import { revalidateTag, unstable_cache } from 'next/cache';
import {
  getActiveBanners,
  getActiveFaqs,
  getActiveOffers,
  getCategoryBySlug,
  getProductBySlug,
  getVisibleCategories,
  listPublicProducts,
  type ProductFilterInput,
} from '@/lib/services/storefront-service';

export const STOREFRONT_CACHE_TAGS = {
  banners: 'storefront:banners',
  categories: 'storefront:categories',
  offers: 'storefront:offers',
  faqs: 'storefront:faqs',
  products: 'storefront:products',
} as const;

export const getCachedActiveBanners = unstable_cache(
  async () => getActiveBanners(),
  ['storefront-active-banners'],
  { revalidate: 60, tags: [STOREFRONT_CACHE_TAGS.banners] },
);

export const getCachedVisibleCategories = unstable_cache(
  async () => getVisibleCategories(),
  ['storefront-visible-categories'],
  { revalidate: 60, tags: [STOREFRONT_CACHE_TAGS.categories] },
);

export const getCachedCategoryBySlug = unstable_cache(
  async (slug: string) => getCategoryBySlug(slug),
  ['storefront-category-by-slug'],
  { revalidate: 60, tags: [STOREFRONT_CACHE_TAGS.categories] },
);

export const getCachedActiveOffers = unstable_cache(
  async () => getActiveOffers(),
  ['storefront-active-offers'],
  { revalidate: 60, tags: [STOREFRONT_CACHE_TAGS.offers] },
);

export const getCachedActiveFaqs = unstable_cache(
  async () => getActiveFaqs(),
  ['storefront-active-faqs'],
  { revalidate: 300, tags: [STOREFRONT_CACHE_TAGS.faqs] },
);

export const getCachedHomeProducts = unstable_cache(
  async () => listPublicProducts({ limit: 24, sort: 'default' }),
  ['storefront-home-products'],
  { revalidate: 60, tags: [STOREFRONT_CACHE_TAGS.products] },
);

export const getCachedUnder299Check = unstable_cache(
  async () => listPublicProducts({ maxPricePaise: 29900, limit: 1 }),
  ['storefront-under-299-check'],
  { revalidate: 60, tags: [STOREFRONT_CACHE_TAGS.products] },
);

export const getCachedProductDetail = unstable_cache(
  async (slug: string) => getProductBySlug(slug),
  ['storefront-product-detail'],
  { revalidate: 60, tags: [STOREFRONT_CACHE_TAGS.products] },
);

export const getCachedProductList = unstable_cache(
  async (
    categorySlug: string | undefined,
    query: string | undefined,
    maxPricePaise: number | undefined,
    dealsOnly: boolean,
    sort: ProductFilterInput['sort'],
    limit: number,
  ) =>
    listPublicProducts({
      categorySlug,
      query,
      maxPricePaise,
      dealsOnly,
      sort,
      limit,
    }),
  ['storefront-product-list'],
  { revalidate: 60, tags: [STOREFRONT_CACHE_TAGS.products] },
);

/**
 * Invalidates public storefront cache tags after admin content mutations.
 */
export function invalidateStorefrontCache(
  tag?: (typeof STOREFRONT_CACHE_TAGS)[keyof typeof STOREFRONT_CACHE_TAGS],
): void {
  if (tag) {
    revalidateTag(tag);
    return;
  }
  for (const t of Object.values(STOREFRONT_CACHE_TAGS)) {
    revalidateTag(t);
  }
}
