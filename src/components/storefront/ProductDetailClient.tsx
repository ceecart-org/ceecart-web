'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Package, Plus, ShieldCheck, ShoppingBag, Truck } from 'lucide-react';
import type { PublicProductDetail } from '@/lib/services/storefront-service';
import { CloudinaryImage } from '@/components/storefront/CloudinaryImage';
import { useStorefront } from '@/components/storefront/StorefrontContext';
import { formatINR } from '@/lib/utils/money';

export function ProductDetailClient({ product }: { product: PublicProductDetail }) {
  const router = useRouter();
  const { addToCart, loadingCart } = useStorefront();
  const [buyingNow, setBuyingNow] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(
    product.variants[0]?.id ?? null,
  );
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);

  const selectedVariant = useMemo(
    () => product.variants.find((v) => v.id === selectedVariantId) ?? null,
    [product.variants, selectedVariantId],
  );

  const activePrice = selectedVariant?.sellingPricePaise ?? product.sellingPricePaise;
  const activeMrp = selectedVariant?.originalPricePaise ?? product.originalPricePaise;
  const activeStock = selectedVariant?.availableStock ?? product.availableStock;
  const activeSku = selectedVariant?.sku ?? product.sku;
  const discountPct =
    activeMrp > activePrice && activeMrp > 0
      ? Math.round(((activeMrp - activePrice) / activeMrp) * 100)
      : 0;
  const savingsPaise = Math.max(0, activeMrp - activePrice);

  const activeImage = product.images[selectedImageIdx] ?? product.images[0] ?? null;

  const handleDirectCheckout = async () => {
    if (activeStock <= 0 || buyingNow) return;
    setBuyingNow(true);
    try {
      await addToCart(product.id, selectedVariantId, quantity);
      router.push('/checkout');
    } finally {
      setBuyingNow(false);
    }
  };

  return (
    <div className="cc-card cc-pdp-card">
      <div className="cc-pdp-gallery">
        <div className="cc-pdp-mainimg">
          {activeImage?.url ? (
            <CloudinaryImage
              src={activeImage.url}
              alt={activeImage.altText ?? product.name}
              fill
              priority
              sizes="(max-width: 760px) 92vw, 520px"
              style={{ objectFit: 'cover' }}
            />
          ) : (
            <Package size={72} color="var(--muted)" strokeWidth={1.4} />
          )}
          {discountPct > 0 ? <span className="cc-discount">{discountPct}% OFF</span> : null}
        </div>

        {product.images.length > 1 ? (
          <div className="cc-pdp-thumbs">
            {product.images.map((img, idx) => (
              <button
                key={img.id}
                type="button"
                onClick={() => setSelectedImageIdx(idx)}
                className={`cc-pdp-thumb ${idx === selectedImageIdx ? 'active' : ''}`}
                aria-label={`View image ${idx + 1}`}
              >
                {img.url ? (
                  <CloudinaryImage
                    src={img.url}
                    alt={img.altText ?? product.name}
                    width={64}
                    height={64}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : null}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="cc-pdp-info">
        <div className="cc-pdp-crumb">
          <Link href={`/categories/${product.categorySlug}`}>{product.categoryName}</Link>
          {product.subcategoryName && product.subcategorySlug ? (
            <>
              <span>/</span>
              <Link href={`/categories/${product.categorySlug}?sub=${product.subcategorySlug}`}>
                {product.subcategoryName}
              </Link>
            </>
          ) : null}
        </div>

        <h1 className="cc-pdp-title">{product.name}</h1>

        <div className="cc-pdp-meta">
          <span className={`cc-pdp-stock ${activeStock > 0 ? 'in' : 'out'}`}>
            <CheckCircle2 size={14} />
            {activeStock > 0 ? `In stock (${activeStock} available)` : 'Currently out of stock'}
          </span>
          <span className="cc-pdp-sku">SKU: {activeSku}</span>
        </div>

        <div className="cc-pdp-pricebox">
          <div className="cc-pdp-pricerow">
            <strong>{formatINR(activePrice)}</strong>
            {activeMrp > activePrice ? <del>{formatINR(activeMrp)}</del> : null}
            {savingsPaise > 0 ? (
              <span className="cc-pdp-save">You save {formatINR(savingsPaise)}</span>
            ) : null}
          </div>
          <div className="cc-pdp-taxnote">Inclusive of all taxes · Ready for dispatch</div>
        </div>

        {product.variants.length > 0 ? (
          <div className="cc-pdp-block">
            <div className="cc-pdp-label">Select option</div>
            <div className="cc-pdp-variants">
              {product.variants.map((variant) => {
                const label =
                  Object.entries(variant.attributes)
                    .map(([k, v]) => `${k}: ${v}`)
                    .join(' · ') || variant.sku;
                const active = variant.id === selectedVariantId;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => {
                      setSelectedVariantId(variant.id);
                      setQuantity(1);
                    }}
                    className={`cc-pdp-variant ${active ? 'active' : ''}`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="cc-pdp-block">
          <div className="cc-pdp-qtyrow">
            <span className="cc-pdp-label" style={{ marginBottom: 0 }}>
              Quantity
            </span>
            <div className="cc-pdp-stepper">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
              >
                −
              </button>
              <span>{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(Math.max(1, activeStock), q + 1))}
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>
          </div>

          <div className="cc-pdp-actions">
            <button
              type="button"
              className="cc-pdp-btn cc-pdp-btn-cart"
              disabled={activeStock <= 0 || loadingCart}
              onClick={() => void addToCart(product.id, selectedVariantId, quantity)}
            >
              <Plus size={18} strokeWidth={2.3} />
              <span>{activeStock <= 0 ? 'Out of stock' : 'Add to cart'}</span>
            </button>

            <button
              type="button"
              className="cc-pdp-btn cc-pdp-btn-checkout"
              disabled={activeStock <= 0 || loadingCart || buyingNow}
              onClick={() => void handleDirectCheckout()}
            >
              <ShoppingBag size={18} strokeWidth={2.1} />
              <span>{buyingNow ? 'Proceeding...' : 'Checkout'}</span>
              <ArrowRight size={16} strokeWidth={2.2} />
            </button>
          </div>
        </div>

        <div className="cc-pdp-trust">
          <div>
            <ShieldCheck size={16} color="var(--green)" />
            <span>Online Pay &amp; COD supported</span>
          </div>
          <div>
            <Truck size={16} color="var(--green)" />
            <span>Fast doorstep delivery</span>
          </div>
        </div>

        <div className="cc-pdp-desc">
          <h2>Product details</h2>
          <p>{product.description}</p>
        </div>
      </div>
    </div>
  );
}
