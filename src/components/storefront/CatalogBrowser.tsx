'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { PackageSearch, SlidersHorizontal, X } from 'lucide-react';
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
  const [filterOpen, setFilterOpen] = useState(false);

  const mainCategories = useMemo(
    () => categories.filter((c) => c.parentId === null && c.productCount > 0),
    [categories],
  );

  const topCategories = useMemo(() => mainCategories.slice(0, 5), [mainCategories]);

  const filtered = useMemo(() => {
    let list = [...initialProducts];
    if (selectedSlug === 'under-299') {
      list = list.filter((p) => p.sellingPricePaise < 29900);
    } else if (selectedSlug !== 'all') {
      list = list.filter((p) => p.categorySlug === selectedSlug);
    }

    if (sort === 'price_asc') {
      list.sort((a, b) => a.sellingPricePaise - b.sellingPricePaise);
    } else if (sort === 'price_desc') {
      list.sort((a, b) => b.sellingPricePaise - a.sellingPricePaise);
    } else if (sort === 'discount') {
      list.sort((a, b) => b.discountPercent - a.discountPercent);
    }

    return list;
  }, [initialProducts, selectedSlug, sort]);

  const activeFilterCount = (selectedSlug !== 'all' ? 1 : 0) + (sort !== 'default' ? 1 : 0);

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

        {filterDrawerMode ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {activeFilterCount > 0 ? (
              <button
                type="button"
                className="cc-linkbtn"
                onClick={() => {
                  setSelectedSlug('all');
                  setSort('default');
                }}
              >
                Reset
              </button>
            ) : null}
            <button
              type="button"
              className="cc-btn outline"
              style={{ padding: '8px 16px', fontSize: '13.5px' }}
              onClick={() => setFilterOpen(true)}
            >
              <SlidersHorizontal size={16} />
              <span>Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
            </button>
          </div>
        ) : selectedSlug !== 'all' || sort !== 'default' ? (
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

      {!filterDrawerMode && initialProducts.length > 0 ? (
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

      {filterDrawerMode ? (
        <button
          type="button"
          className="cc-mobile-filter-fab"
          onClick={() => setFilterOpen(true)}
          aria-label="Open filters"
        >
          <SlidersHorizontal size={16} strokeWidth={2.2} />
          <span>Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
        </button>
      ) : null}

      {filterDrawerMode && filterOpen ? (
        <>
          <div className="cc-overlay" onClick={() => setFilterOpen(false)} aria-hidden="true" />
          <aside className="cc-drawer" aria-label="Filter products">
            <div className="cc-drawerhead">
              <h2>Filters &amp; Sort</h2>
              <button
                type="button"
                className="cc-close"
                onClick={() => setFilterOpen(false)}
                aria-label="Close filters"
              >
                <X size={18} />
              </button>
            </div>

            <div className="cc-drawerbody" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div className="cc-catpage-filter-group">
                <h3 style={{ margin: '0 0 10px', fontSize: '13px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Categories
                </h3>
                <div className="cc-catpage-filter-list">
                  <button
                    type="button"
                    onClick={() => setSelectedSlug('all')}
                    className={selectedSlug === 'all' ? 'on' : ''}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '9px 12px',
                      borderRadius: '10px',
                      border: '1px solid var(--line)',
                      background: selectedSlug === 'all' ? 'var(--green)' : 'var(--white)',
                      color: selectedSlug === 'all' ? '#fff' : 'var(--ink)',
                      fontWeight: 600,
                      fontSize: '13.5px',
                      cursor: 'pointer',
                    }}
                  >
                    <span>All products</span>
                  </button>
                  {mainCategories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedSlug(cat.slug)}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '9px 12px',
                        borderRadius: '10px',
                        border: '1px solid var(--line)',
                        background: selectedSlug === cat.slug ? 'var(--green)' : 'var(--white)',
                        color: selectedSlug === cat.slug ? '#fff' : 'var(--ink)',
                        fontWeight: 600,
                        fontSize: '13.5px',
                        cursor: 'pointer',
                      }}
                    >
                      <span>{cat.name}</span>
                      <small style={{ opacity: 0.8 }}>{cat.productCount}</small>
                    </button>
                  ))}
                  {hasUnder299 ? (
                    <button
                      type="button"
                      onClick={() => setSelectedSlug('under-299')}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '9px 12px',
                        borderRadius: '10px',
                        border: '1px solid var(--line)',
                        background: selectedSlug === 'under-299' ? 'var(--green)' : 'var(--white)',
                        color: selectedSlug === 'under-299' ? '#fff' : 'var(--ink)',
                        fontWeight: 600,
                        fontSize: '13.5px',
                        cursor: 'pointer',
                      }}
                    >
                      <span>Under ₹299</span>
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="cc-catpage-filter-divider" />

              <div className="cc-catpage-filter-group">
                <h3 style={{ margin: '0 0 10px', fontSize: '13px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Sort by
                </h3>
                <div className="cc-catpage-filter-list">
                  {SORT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setSort(opt.value)}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '9px 12px',
                        borderRadius: '10px',
                        border: '1px solid var(--line)',
                        background: sort === opt.value ? 'var(--green)' : 'var(--white)',
                        color: sort === opt.value ? '#fff' : 'var(--ink)',
                        fontWeight: 600,
                        fontSize: '13.5px',
                        cursor: 'pointer',
                      }}
                    >
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="cc-drawerbottom" style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: '10px' }}>
              <button
                type="button"
                className="cc-btn outline"
                onClick={() => {
                  setSelectedSlug('all');
                  setSort('default');
                }}
              >
                Reset
              </button>
              <button
                type="button"
                className="cc-btn"
                onClick={() => setFilterOpen(false)}
              >
                Show {filtered.length} product{filtered.length === 1 ? '' : 's'}
              </button>
            </div>
          </aside>
        </>
      ) : null}
    </section>
  );
}
