'use client';

import React from 'react';
import Link from 'next/link';
import { Package, ShoppingCart, Trash2 } from 'lucide-react';
import { CloudinaryImage } from '@/components/storefront/CloudinaryImage';
import { useStorefront } from '@/components/storefront/StorefrontContext';
import { MIN_ORDER_CHECKOUT_PAISE } from '@/lib/utils/checkout-pricing';
import { formatINR } from '@/lib/utils/money';

export default function CartPage() {
  const { cart, loadingCart, updateCartQty, removeCartItem } = useStorefront();
  const shortfallPaise = Math.max(0, MIN_ORDER_CHECKOUT_PAISE - cart.subtotalPaise);

  return (
    <main className="wrap" style={{ paddingTop: '28px', paddingBottom: '40px' }}>
      <h1 style={{ margin: '0 0 18px', fontSize: '28px', fontWeight: 800 }}>Shopping cart</h1>

      {cart.items.length === 0 ? (
        <div className="cc-empty">
          <ShoppingCart size={40} color="var(--green)" style={{ margin: '0 auto' }} />
          <h3>Your cart is empty</h3>
          <p>Browse our categories and add everyday essentials to your cart.</p>
          <Link href="/shop" className="cc-btn" style={{ marginTop: '12px' }}>
            Explore products →
          </Link>
        </div>
      ) : (
        <div className="cc-cart-layout">
          <div className="cc-card cc-cart-items-card">
            {cart.items.map((item) => (
              <div className="cc-cartpage-row" key={item.id}>
                <Link href={`/products/${item.slug}`} className="cc-cartpage-thumb">
                  {item.imageUrl ? (
                    <CloudinaryImage
                      src={item.imageUrl}
                      alt={item.name}
                      width={76}
                      height={76}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    <Package size={26} color="var(--muted)" />
                  )}
                </Link>

                <div className="cc-cartpage-info">
                  <Link href={`/products/${item.slug}`} className="cc-cartpage-title">
                    {item.name}
                  </Link>
                  <div className="cc-cartpage-meta">
                    Unit price: {formatINR(item.unitPricePaise)} · SKU: {item.sku}
                  </div>

                  <div className="cc-cart-controls">
                    <div className="cc-qty" style={{ marginTop: 0 }}>
                      <button
                        type="button"
                        disabled={loadingCart}
                        onClick={() => void updateCartQty(item.id, item.quantity - 1)}
                        aria-label="Decrease quantity"
                      >
                        −
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        type="button"
                        disabled={loadingCart || item.quantity >= item.availableStock}
                        onClick={() => void updateCartQty(item.id, item.quantity + 1)}
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      className="cc-remove-btn"
                      disabled={loadingCart}
                      onClick={() => void removeCartItem(item.id)}
                      aria-label={`Remove ${item.name} from cart`}
                    >
                      <Trash2 size={14} />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>

                <div className="cc-cartpage-total">
                  <strong>{formatINR(item.lineTotalPaise)}</strong>
                </div>
              </div>
            ))}
          </div>

          <aside className="cc-card cc-cart-summary">
            <h2 style={{ margin: '0 0 14px', fontSize: '20px', fontWeight: 800 }}>Order summary</h2>
            <div className="cc-total">
              <span>Items ({cart.itemCount})</span>
              <span>{formatINR(cart.subtotalPaise)}</span>
            </div>
            {shortfallPaise > 0 ? (
              <div className="cc-alert error" style={{ margin: '0 0 16px', fontSize: '13px' }}>
                Minimum order value is <strong>{formatINR(MIN_ORDER_CHECKOUT_PAISE)}</strong>. Add{' '}
                <strong>{formatINR(shortfallPaise)}</strong> more to unlock checkout &amp; free
                delivery.
              </div>
            ) : (
              <div className="cc-alert success" style={{ margin: '0 0 16px', fontSize: '13px' }}>
                Free delivery unlocked on your order (above ₹399)!
              </div>
            )}
            <div style={{ display: 'grid', gap: '10px' }}>
              <Link
                href="/checkout"
                className="cc-btn"
                aria-disabled={shortfallPaise > 0}
                style={shortfallPaise > 0 ? { pointerEvents: 'none', opacity: 0.55 } : undefined}
              >
                Proceed to checkout →
              </Link>
              <Link href="/shop" className="cc-btn outline">
                Continue shopping
              </Link>
            </div>
          </aside>
        </div>
      )}
    </main>
  );
}
