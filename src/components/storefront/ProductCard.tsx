'use client';

import React from 'react';
import Link from 'next/link';
import { Heart, Package, Plus } from 'lucide-react';
import type { PublicProductSummary } from '@/lib/services/storefront-service';
import { CloudinaryImage } from '@/components/storefront/CloudinaryImage';
import { useStorefront } from '@/components/storefront/StorefrontContext';
import { formatINR } from '@/lib/utils/money';

export function ProductCard({ product }: { product: PublicProductSummary }) {
  const { wishlist, addToCart, toggleWishlist, loadingCart } = useStorefront();
  const isSaved = wishlist.some((w) => w.productId === product.id);
  const outOfStock = product.availableStock <= 0 || product.availabilityStatus === 'out_of_stock';

  return (
    <article className="cc-product">
      <div className="cc-productpic">
        <Link
          href={`/products/${product.slug}`}
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          {product.primaryImageUrl ? (
            <CloudinaryImage
              src={product.primaryImageUrl}
              alt={product.primaryImageAlt ?? product.name}
              fill
              sizes="(max-width: 760px) 45vw, (max-width: 1100px) 22vw, 210px"
              style={{ objectFit: 'cover' }}
            />
          ) : (
            <Package size={48} color="var(--muted)" strokeWidth={1.5} />
          )}
        </Link>

        {product.discountPercent > 0 ? (
          <span className="cc-discount">{product.discountPercent}% OFF</span>
        ) : null}

        <button
          type="button"
          className={`cc-wish ${isSaved ? 'on' : ''}`}
          aria-label={isSaved ? `Remove ${product.name} from wishlist` : `Save ${product.name}`}
          aria-pressed={isSaved}
          onClick={() => void toggleWishlist(product.id)}
        >
          <Heart
            size={17}
            strokeWidth={2}
            fill={isSaved ? 'currentColor' : 'none'}
          />
        </button>
      </div>

      <div className="cc-info">
        <Link className="cc-name" href={`/products/${product.slug}`}>
          {product.name}
        </Link>
        <div className="cc-price">
          <strong>{formatINR(product.sellingPricePaise)}</strong>
          {product.originalPricePaise > product.sellingPricePaise ? (
            <del>{formatINR(product.originalPricePaise)}</del>
          ) : null}
        </div>

        {product.hasVariants ? (
          <Link className="cc-add" href={`/products/${product.slug}`}>
            Select options
          </Link>
        ) : (
          <button
            type="button"
            className="cc-add"
            disabled={outOfStock || loadingCart}
            onClick={() => void addToCart(product.id, null, 1)}
          >
            <Plus size={16} strokeWidth={2.2} />
            {outOfStock ? 'Out of stock' : 'Add to cart'}
          </button>
        )}
      </div>
    </article>
  );
}
