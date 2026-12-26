'use client';

import React from 'react';
import Link from 'next/link';
import { LayoutGrid } from 'lucide-react';
import type { PublicCategory } from '@/lib/services/storefront-service';
import { CloudinaryImage } from '@/components/storefront/CloudinaryImage';

export function CategoriesDirectoryClient({ categories }: { categories: PublicCategory[] }) {
  return (
    <>
      <div className="cc-catdir-count">
        {categories.length} {categories.length === 1 ? 'category' : 'categories'}
      </div>

      {categories.length === 0 ? (
        <div className="cc-empty">
          <LayoutGrid size={34} color="var(--green)" style={{ margin: '0 auto' }} />
          <h3>No categories available</h3>
          <p>Categories published in the admin console will appear here.</p>
        </div>
      ) : (
        <div className="cc-catdir-grid">
          {categories.map((cat) => (
            <Link key={cat.id} className="cc-catdir-card" href={`/categories/${cat.slug}`}>
              <div className="cc-catdir-thumb">
                {cat.imageUrl ? (
                  <CloudinaryImage
                    src={cat.imageUrl}
                    alt={cat.name}
                    fill
                    sizes="(max-width: 760px) 30vw, 220px"
                    style={{ objectFit: 'cover' }}
                  />
                ) : (
                  <LayoutGrid size={34} color="var(--green)" strokeWidth={1.6} />
                )}
              </div>
              <span>{cat.name}</span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
