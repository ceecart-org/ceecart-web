'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronLeft, ChevronRight, PackageSearch, SlidersHorizontal, X } from 'lucide-react';
import type { PublicCategory, PublicProductSummary } from '@/lib/services/storefront-service';
import { ProductCard } from '@/components/storefront/ProductCard';

interface CatalogBrowserProps {
  initialProducts: PublicProductSummary[];
  categories: PublicCategory[];
  hasUnder299?: boolean;
  heading?: string;
  initialCategorySlug?: string;
  initialSort?: 'default' | 'price_asc' | 'price_desc' | 'discount';
  showCategoryFilters?: boolean;
  filterDrawerMode?: boolean;
}

const PAGE_SIZE = 20;

const SORT_OPTIONS: Array<{
  value: 'default' | 'price_asc' | 'price_desc' | 'discount';
  label: string;
}> = [
  { value: 'default', label: 'Featured' },
  { value: 'price_asc', label: 'Price: Low to high' },
  { value: 'price_desc', label: 'Price: High to low' },
  { value: 'discount', label: 'Biggest savings' },
];

export function CatalogBrowser({
  initialProducts,
  categories,
  hasUnder299 = false,
  heading = 'All products',
  initialCategorySlug = 'all',
  initialSort = 'default',
  showCategoryFilters = true,
  filterDrawerMode = false,
}: CatalogBrowserProps) {
  const [selectedSlug, setSelectedSlug] = useState<string>(initialCategorySlug);
  const [sort, setSort] = useState<'default' | 'price_asc' | 'price_desc' | 'discount'>(
    initialSort,
  );
  const [currentPage, setCurrentPage] = useState(1);
  const [filterOpen, setFilterOpen] = useState(false);

  const initialExpandedParent = useMemo(() => {
    if (!initialCategorySlug || initialCategorySlug === 'all') return null;
    const match = categories.find((c) => c.slug === initialCategorySlug);
    if (!match) return null;
    return match.parentId ?? match.id;
  }, [categories, initialCategorySlug]);

  const [expandedCatId, setExpandedCatId] = useState<number | null>(initialExpandedParent);

  const mainCategories = useMemo(
    () => categories.filter((c) => c.parentId === null && c.productCount > 0),
    [categories],
  );

  const subcategoriesByParent = useMemo(() => {
    const map = new Map<number, PublicCategory[]>();
    for (const c of categories) {
      if (c.parentId !== null) {
        const list = map.get(c.parentId) ?? [];
        list.push(c);
        map.set(c.parentId, list);
      }
    }
    return map;
  }, [categories]);

  const topCategories = useMemo(() => mainCategories.slice(0, 5), [mainCategories]);

  const selectedCategoryObj = useMemo(
    () => categories.find((c) => c.slug === selectedSlug) ?? null,
    [categories, selectedSlug],
  );

  const filtered = useMemo(() => {
    let list = [...initialProducts];
    if (selectedSlug === 'under-299') {
      list = list.filter((p) => p.sellingPricePaise < 29900);
    } else if (selectedSlug !== 'all') {
      list = list.filter(
        (p) =>
          p.categorySlug === selectedSlug ||
          p.subcategorySlug === selectedSlug ||
          (selectedCategoryObj
            ? p.categoryId === selectedCategoryObj.id ||
              p.subcategoryId === selectedCategoryObj.id
            : false),
      );
    }

    if (sort === 'price_asc') {
      list.sort((a, b) => a.sellingPricePaise - b.sellingPricePaise);
    } else if (sort === 'price_desc') {
      list.sort((a, b) => b.sellingPricePaise - a.sellingPricePaise);
    } else if (sort === 'discount') {
      list.sort((a, b) => b.discountPercent - a.discountPercent);
    }

    return list;
  }, [initialProducts, selectedSlug, selectedCategoryObj, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginated = useMemo(() => {
    if (!filterDrawerMode) return filtered;
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, filterDrawerMode, safePage]);

  const selectCategory = (slug: string, onSelect?: () => void) => {
    setSelectedSlug(slug);
    setCurrentPage(1);
    onSelect?.();
  };

  const selectSort = (nextSort: 'default' | 'price_asc' | 'price_desc' | 'discount', onSelect?: () => void) => {
    setSort(nextSort);
    setCurrentPage(1);
    onSelect?.();
  };

  const goToPage = (page: number) => {
    const clamped = Math.max(1, Math.min(totalPages, page));
    setCurrentPage(clamped);
    const el = document.getElementById('catalog');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const activeFilterCount = (selectedSlug !== 'all' ? 1 : 0) + (sort !== 'default' ? 1 : 0);

  const renderShopFilterContent = (onSelect?: () => void) => (
    <div className="cc-catpage-filter-box">
      <div className="cc-catpage-filter-group">
        <h3>Categories</h3>
        <div className="cc-shop-filter-list">
          <button
            type="button"
            className={selectedSlug === 'all' ? 'on' : ''}
            onClick={() => selectCategory('all', onSelect)}
          >
            <span>All products</span>
          </button>

          {mainCategories.map((cat) => {
            const subs = subcategoriesByParent.get(cat.id) ?? [];
            const isOpen = expandedCatId === cat.id;
            const isParentActive = selectedSlug === cat.slug;
            return (
              <div key={cat.id} className="cc-shop-cat-group">
                <div className={`cc-shop-acc-row ${isParentActive ? 'on' : ''}`}>
                  <button
                    type="button"
                    className={`cc-shop-acc-main ${isParentActive ? 'on' : ''}`}
                    onClick={() => {
                      if (subs.length > 0) {
                        setExpandedCatId((prev) => (prev === cat.id ? null : cat.id));
                      }
                      selectCategory(cat.slug, subs.length === 0 ? onSelect : undefined);
                    }}
                  >
                    <span>{cat.name}</span>
                  </button>
                  {subs.length > 0 ? (
                    <button
                      type="button"
                      className={`cc-shop-acc-chev ${isOpen ? 'open' : ''} ${isParentActive ? 'on' : ''}`}
                      aria-label={`Toggle ${cat.name} subcategories`}
                      aria-expanded={isOpen}
                      onClick={() => setExpandedCatId((prev) => (prev === cat.id ? null : cat.id))}
                    >
                      <ChevronDown size={15} />
                    </button>
                  ) : null}
                </div>

                {subs.length > 0 && isOpen ? (
                  <div className="cc-shop-sublist">
                    {subs.map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        className={`cc-shop-subbtn ${selectedSlug === sub.slug ? 'on' : ''}`}
                        onClick={() => selectCategory(sub.slug, onSelect)}
                      >
                        <span>{sub.name}</span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      <div className="cc-catpage-filter-divider" />

      <div className="cc-catpage-filter-group">
        <h3>Sort by</h3>
        <div className="cc-shop-filter-list">
          {SORT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={sort === opt.value ? 'on' : ''}
              onClick={() => selectSort(opt.value, onSelect)}
            >
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  if (filterDrawerMode) {
    const startIdx = filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
    const endIdx = Math.min(filtered.length, safePage * PAGE_SIZE);

    return (
      <section className="cc-section" id="catalog" style={{ marginTop: '12px' }}>
        <div className="cc-catpage-layout">
          <aside className="cc-catpage-sidebar cc-shop-sidebar" aria-label="Shop filters">
            {renderShopFilterContent()}
          </aside>

          <div>
            <div className="cc-section-head" style={{ marginBottom: '16px' }}>
              <div>
                <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 800 }}>{heading}</h1>
                <p>
                  {filtered.length === 0
                    ? 'No products match the current selection.'
                    : `Showing ${startIdx}–${endIdx} of ${filtered.length} product${filtered.length === 1 ? '' : 's'}`}
                </p>
              </div>

              {activeFilterCount > 0 ? (
                <button
                  type="button"
                  className="cc-linkbtn"
                  onClick={() => {
                    setSelectedSlug('all');
                    setSort('default');
                    setCurrentPage(1);
                  }}
                >
                  Reset filters
                </button>
              ) : null}
            </div>

            {paginated.length === 0 ? (
              <div className="cc-empty">
                <PackageSearch size={38} color="var(--green)" style={{ margin: '0 auto' }} />
                <h3>No products match this filter</h3>
                <p>Try selecting another category or clearing your active filters.</p>
              </div>
            ) : (
              <>
                <div className="cc-catpage-products">
                  {paginated.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>

                {totalPages > 1 ? (
                  <nav className="cc-pagination" aria-label="Product pagination">
                    <button
                      type="button"
                      className="cc-page-btn"
                      disabled={safePage <= 1}
                      onClick={() => goToPage(safePage - 1)}
                    >
                      <ChevronLeft size={16} />
                      <span>Prev</span>
                    </button>

                    <div className="cc-page-numbers">
                      {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => (
                        <button
                          key={page}
                          type="button"
                          className={`cc-page-num ${page === safePage ? 'on' : ''}`}
                          onClick={() => goToPage(page)}
                          aria-current={page === safePage ? 'page' : undefined}
                        >
                          {page}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      className="cc-page-btn"
                      disabled={safePage >= totalPages}
                      onClick={() => goToPage(safePage + 1)}
                    >
                      <span>Next</span>
                      <ChevronRight size={16} />
                    </button>
                  </nav>
                ) : null}
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          className="cc-mobile-filter-fab"
          onClick={() => setFilterOpen(true)}
          aria-label="Open filters"
        >
          <SlidersHorizontal size={16} strokeWidth={2.2} />
          <span>Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
        </button>

        {filterOpen ? (
          <div
            className="cc-mobile-filter-overlay"
            role="dialog"
            aria-modal="true"
            aria-label="Shop filters"
          >
            <div className="cc-mobile-filter-sheet">
              <div className="cc-mobile-filter-head">
                <h2>Filters &amp; Sort</h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {activeFilterCount > 0 ? (
                    <button
                      type="button"
                      className="cc-linkbtn"
                      onClick={() => {
                        setSelectedSlug('all');
                        setSort('default');
                        setCurrentPage(1);
                        setFilterOpen(false);
                      }}
                    >
                      Reset
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="cc-mobile-close"
                    onClick={() => setFilterOpen(false)}
                    aria-label="Close filters"
                  >
                    <X size={20} />
                  </button>
                </div>
              </div>

              <div className="cc-mobile-filter-body">
                {renderShopFilterContent(() => setFilterOpen(false))}
              </div>
            </div>
          </div>
        ) : null}
      </section>
    );
  }

  return (
    <section className="cc-section" id="catalog">
      <div className="cc-section-head">
        <div>
          <h2>{heading}</h2>
          <p>
            {filtered.length === 0
              ? 'No products match the current selection.'
              : `${filtered.length} product${filtered.length === 1 ? '' : 's'} available`}
          </p>
        </div>

        {selectedSlug !== 'all' || sort !== 'default' ? (
          <button
            type="button"
            className="cc-linkbtn"
            onClick={() => {
              setSelectedSlug('all');
              setSort('default');
            }}
          >
            Reset filters
          </button>
        ) : (
          <Link className="cc-linkbtn" href="/shop">
            View full catalog →
          </Link>
        )}
      </div>

      {initialProducts.length > 0 ? (
        <div className="cc-filters">
          {showCategoryFilters ? (
            <>
              <button
                type="button"
                className={selectedSlug === 'all' ? 'on' : ''}
                onClick={() => setSelectedSlug('all')}
              >
                All products
              </button>
              {topCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={selectedSlug === cat.slug ? 'on' : ''}
                  onClick={() => setSelectedSlug(cat.slug)}
                >
                  {cat.name}
                </button>
              ))}
              {hasUnder299 ? (
                <button
                  type="button"
                  className={selectedSlug === 'under-299' ? 'on' : ''}
                  onClick={() => setSelectedSlug('under-299')}
                >
                  Under ₹299
                </button>
              ) : null}
            </>
          ) : null}

          <select
            aria-label="Sort products"
            value={sort}
            onChange={(e) =>
              setSort(e.target.value as 'default' | 'price_asc' | 'price_desc' | 'discount')
            }
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.value === 'default' ? `Sort: ${opt.label}` : opt.label}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {filtered.length === 0 ? (
        <div className="cc-empty">
          <PackageSearch size={38} color="var(--green)" style={{ margin: '0 auto' }} />
          <h3>No products available yet</h3>
          <p>
            Products added by the store administrator in TiDB will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="cc-products">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </section>
  );
}
