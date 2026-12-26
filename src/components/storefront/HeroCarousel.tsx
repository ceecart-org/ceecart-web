'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import type { PublicBanner } from '@/lib/services/storefront-service';
import { CloudinaryImage } from '@/components/storefront/CloudinaryImage';

export function HeroCarousel({ banners }: { banners: PublicBanner[] }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (banners.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % banners.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [banners.length]);

  if (banners.length === 0) {
    return null;
  }

  const current = banners[index] ?? banners[0];
  if (!current) return null;

  const hasText = Boolean(
    current.heading.trim() ||
      current.description?.trim() ||
      (current.buttonText?.trim() && current.buttonUrl?.trim()),
  );

  return (
    <section
      className={`cc-hero ${hasText ? '' : 'image-only'}`}
      aria-label="Featured offers"
    >
      {hasText ? (
        <>
          <div className="cc-hero-text">
            <span className="cc-eyebrow">FEATURED COLLECTION</span>
            {current.heading.trim() ? <h1>{current.heading}</h1> : null}
            {current.description?.trim() ? <p>{current.description}</p> : null}
            {current.buttonText?.trim() && current.buttonUrl?.trim() ? (
              <Link className="cc-btn light" href={current.buttonUrl}>
                {current.buttonText} →
              </Link>
            ) : null}
          </div>

          {current.desktopImageUrl ? (
            <div className="cc-hero-art">
              <div className="cc-hero-image-frame" style={{ position: 'relative' }}>
                <CloudinaryImage
                  src={current.desktopImageUrl}
                  alt={current.heading || 'Featured banner'}
                  fill
                  priority
                  sizes="(max-width: 760px) 100vw, 440px"
                  style={{ objectFit: 'cover' }}
                />
              </div>
            </div>
          ) : null}
        </>
      ) : current.desktopImageUrl ? (
        current.buttonUrl?.trim() ? (
          <Link href={current.buttonUrl} style={{ display: 'block', width: '100%' }}>
            <CloudinaryImage
              src={current.desktopImageUrl}
              alt="Featured banner"
              width={1200}
              height={420}
              priority
              sizes="(max-width: 760px) 100vw, 1180px"
              style={{ width: '100%', height: 'auto', display: 'block' }}
            />
          </Link>
        ) : (
          <CloudinaryImage
            src={current.desktopImageUrl}
            alt="Featured banner"
            width={1200}
            height={420}
            priority
            sizes="(max-width: 760px) 100vw, 1180px"
            style={{ width: '100%', height: 'auto', display: 'block' }}
          />
        )
      ) : null}

      {banners.length > 1 ? (
        <div className="cc-dots" role="tablist" aria-label="Banner slides">
          {banners.map((b, idx) => (
            <button
              key={b.id}
              type="button"
              role="tab"
              className={idx === index ? 'on' : ''}
              onClick={() => setIndex(idx)}
              aria-label={`Slide ${idx + 1}`}
              aria-selected={idx === index}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}
