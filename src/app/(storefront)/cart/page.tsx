'use client';

import React from 'react';
import Link from 'next/link';
import { Package, ShoppingCart, Trash2 } from 'lucide-react';
import { CloudinaryImage } from '@/components/storefront/CloudinaryImage';
import { useStorefront } from '@/components/storefront/StorefrontContext';
import { formatINR } from '@/lib/utils/money';

export default function CartPage() {
  const { cart, loadingCart, updateCartQty, removeCartItem } = useStorefront();

  return (
    <main className="wrap" style={{ paddingTop: '28px' }}>
      <h1 style={{ margin: '0 0 18px', fontSize: '28px', fontWeight: 800 }}>Shopping cart</h1>

      {cart.items.length === 0 ? (
        <div className="cc-empty">
          <ShoppingCart size={40} color="var(--green)" style={{ margin: '0 auto' }} />
          <h3>Your cart is empty</h3>
          <p>Browse our categories and add everyday essentials to your cart.</p>
          <Link href="/products" className="cc-btn" style={{ marginTop: '12px' }}>
            Explore products →
          </Link>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '20px',
            alignItems: 'start',
          }}
        >
          <div className="cc-card" style={{ gridColumn: 'span 2' }}>
            {cart.items.map((item) => (
              <div className="cc-cartrow" key={item.id}>
                <div className="cc-cartrow-thumb">
                  {item.imageUrl ? (
                    <CloudinaryImage
                      src={item.imageUrl}
                      alt={item.name}
                      width={52}
                      height={52}
                      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    />
                  ) : (
                    <Package size={24} color="var(--muted)" />
                  )}
                </div>
                <div>
                  <Link href={`/products/${item.slug}`} style={{ fontWeight: 700, display: 'block' }}>
                    {item.name}
                  </Link>
                  <div style={{ fontSize: '13px', color: 'var(--muted)' }}>
                    Unit price: {formatINR(item.unitPricePaise)} · SKU: {item.sku}
                  </div>
                  <div className="cc-qty">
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
                    <button
                      type="button"
                      disabled={loadingCart}
                      onClick={() => void removeCartItem(item.id)}
                      aria-label="Remove item"
                      style={{ marginLeft: '8px', color: '#b42318' }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
                <strong style={{ fontSize: '16px' }}>{formatINR(item.lineTotalPaise)}</strong>
              </div>
            ))}
          </div>

          <aside className="cc-card">
            <h2 style={{ margin: '0 0 14px', fontSize: '20px', fontWeight: 800 }}>Order summary</h2>
            <div className="cc-total">
              <span>Items ({cart.itemCount})</span>
              <span>{formatINR(cart.subtotalPaise)}</span>
            </div>
            <p style={{ fontSize: '13px', color: 'var(--muted)', margin: '0 0 16px' }}>
              Shipping charges and eligible discounts are calculated at checkout.
            </p>
            <div style={{ display: 'grid', gap: '10px' }}>
              <Link href="/checkout" className="cc-btn">
                Proceed to checkout →
              </Link>
              <Link href="/products" className="cc-btn outline">
                Continue shopping
              </Link>
            </div>
          </aside>
        </div>
      )}
    </main>
  );
}
