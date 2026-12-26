'use client';

import React from 'react';

export interface RedirectCategoryOption {
  id: number;
  name: string;
  slug: string;
}

interface RedirectUrlFieldProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  categories: RedirectCategoryOption[];
  placeholder?: string;
}

const STATIC_PRESETS = [
  { label: 'Shop Page — All Products (/shop)', url: '/shop' },
  { label: 'Catalog — All Products (/products)', url: '/products' },
  { label: 'Special Offers (/products?deals=true)', url: '/products?deals=true' },
  { label: 'Under ₹299 (/products?maxPricePaise=29900)', url: '/products?maxPricePaise=29900' },
];

export function RedirectUrlField({
  label,
  value,
  onChange,
  categories,
  placeholder = 'e.g. /shop or /categories/fashion',
}: RedirectUrlFieldProps) {
  const knownUrls = new Set([
    ...STATIC_PRESETS.map((p) => p.url),
    ...categories.map((c) => `/categories/${c.slug}`),
  ]);
  const selectValue = knownUrls.has(value) ? value : '';

  return (
    <div className="adm-field">
      <span>{label}</span>
      <select
        aria-label={`${label} quick selector`}
        value={selectValue}
        onChange={(e) => {
          if (e.target.value) onChange(e.target.value);
        }}
      >
        <option value="">Choose Shop page or Category...</option>
        <optgroup label="Storefront Pages">
          {STATIC_PRESETS.map((p) => (
            <option key={p.url} value={p.url}>
              {p.label}
            </option>
          ))}
        </optgroup>
        {categories.length > 0 ? (
          <optgroup label="Categories">
            {categories.map((cat) => (
              <option key={cat.id} value={`/categories/${cat.slug}`}>
                {cat.name} (/categories/{cat.slug})
              </option>
            ))}
          </optgroup>
        ) : null}
      </select>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  );
}
