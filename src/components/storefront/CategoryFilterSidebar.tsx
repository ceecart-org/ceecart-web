'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { SlidersHorizontal, X } from 'lucide-react';
import type { PublicCategory, ProductSortOption } from '@/lib/services/storefront-service';

interface CategoryFilterSidebarProps {
  parentSlug: string;
  parentTitle: string;
  subcategories: PublicCategory[];
  activeSubSlug: string;
  sort: ProductSortOption;
}

const SORT_OPTIONS: Array<{ value: ProductSortOption; label: string }> = [
  { value: 'default', label: 'Featured' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'discount', label: 'Best Discount' },
];

export function CategoryFilterSidebar({
  parentSlug,
  parentTitle,
  subcategories,
  activeSubSlug,
  sort,
}: CategoryFilterSidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const buildUrl = (nextSub: string, nextSort: ProductSortOption) => {
    const sp = new URLSearchParams();
    if (nextSub) sp.set('sub', nextSub);
    if (nextSort !== 'default') sp.set('sort', nextSort);
    const qs = sp.toString();
    const base = `/categories/${parentSlug}`;
    return qs ? `${base}?${qs}` : base;
  };

  const activeFilterCount = (activeSubSlug ? 1 : 0) + (sort !== 'default' ? 1 : 0);

  const filterSections = (onSelect?: () => void) => (
    <div className="cc-catpage-filter-box">
      <div className="cc-catpage-filter-group">
        <h3>Subcategories</h3>
        <div className="cc-catpage-filter-list">
          <Link
            href={buildUrl('', sort)}
            className={!activeSubSlug ? 'on' : ''}
            onClick={onSelect}
          >
            <span>All {parentTitle}</span>
          </Link>
          {subcategories.map((sub) => (
            <Link
              key={sub.id}
              href={buildUrl(sub.slug, sort)}
              className={activeSubSlug === sub.slug ? 'on' : ''}
              onClick={onSelect}
            >
              <span>{sub.name}</span>
              <small>{sub.productCount}</small>
            </Link>
          ))}
          {subcategories.length === 0 ? (
            <p style={{ margin: '6px 0 0', fontSize: '12.5px', color: 'var(--muted)' }}>
              No subcategories in this department.
            </p>
          ) : null}
        </div>
      </div>

      <div className="cc-catpage-filter-divider" />

      <div className="cc-catpage-filter-group">
        <h3>Sort by</h3>
        <div className="cc-catpage-filter-list">
          {SORT_OPTIONS.map((opt) => (
            <Link
              key={opt.value}
              href={buildUrl(activeSubSlug, opt.value)}
              className={sort === opt.value ? 'on' : ''}
              onClick={onSelect}
            >
              <span>{opt.label}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="cc-catpage-sidebar" aria-label="Category filters">
        {filterSections()}
      </aside>

      <button
        type="button"
        className="cc-mobile-filter-fab"
        onClick={() => setMobileOpen(true)}
        aria-label="Open filters"
      >
        <SlidersHorizontal size={16} strokeWidth={2.2} />
        <span>Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
      </button>

      {mobileOpen ? (
        <div
          className="cc-mobile-filter-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Category filters"
        >
          <div className="cc-mobile-filter-sheet">
            <div className="cc-mobile-filter-head">
              <h2>Filters &amp; Sort</h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {activeFilterCount > 0 ? (
                  <Link
                    href={buildUrl('', 'default')}
                    className="cc-linkbtn"
                    onClick={() => setMobileOpen(false)}
                  >
                    Reset
                  </Link>
                ) : null}
                <button
                  type="button"
                  className="cc-mobile-close"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close filters"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="cc-mobile-filter-body">
              {filterSections(() => setMobileOpen(false))}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
