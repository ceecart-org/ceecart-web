'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, LayoutGrid } from 'lucide-react';
import type { PublicCategory } from '@/lib/services/storefront-service';
import { CloudinaryImage } from '@/components/storefront/CloudinaryImage';

export function CategorySlider({ categories }: { categories: PublicCategory[] }) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const syncScrollButtons = () => {
    const el = trackRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    syncScrollButtons();
    const el = trackRef.current;
    if (!el) return;
    window.addEventListener('resize', syncScrollButtons);
    return () => window.removeEventListener('resize', syncScrollButtons);
  }, [categories.length]);

  const slideBy = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const distance = Math.max(260, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  return (
    <div className="cc-catslider">
      {canScrollLeft ? (
        <button
          type="button"
          className="cc-cat-arrow prev"
          aria-label="Slide categories left"
          onClick={() => slideBy(-1)}
        >
          <ChevronLeft size={20} strokeWidth={2.2} />
        </button>
      ) : null}

      <div
        ref={trackRef}
        className="cc-catslider-track"
        onScroll={syncScrollButtons}
      >
        {categories.map((cat) => (
          <Link key={cat.id} className="cc-catcard cc-catslide-card" href={`/categories/${cat.slug}`}>
            <div className="cc-catcard-thumb" style={{ position: 'relative' }}>
              {cat.imageUrl ? (
                <CloudinaryImage
                  src={cat.imageUrl}
                  alt={cat.name}
                  fill
                  sizes="(max-width: 760px) 124px, 172px"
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

      {canScrollRight ? (
        <button
          type="button"
          className="cc-cat-arrow next"
          aria-label="Slide categories right"
          onClick={() => slideBy(1)}
        >
          <ChevronRight size={20} strokeWidth={2.2} />
        </button>
      ) : null}
    </div>
  );
}
