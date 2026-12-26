'use client';

import React from 'react';
import Link from 'next/link';
import { Package, X } from 'lucide-react';
import { CloudinaryImage } from '@/components/storefront/CloudinaryImage';
import { useStorefront } from '@/components/storefront/StorefrontContext';
import { formatINR } from '@/lib/utils/money';

export function CartWishlistDrawer() {
  const {
    cart,
    wishlist,
    wishlistAuthenticated,
    drawerMode,
    loadingCart,
    closeDrawer,
    updateCartQty,
    removeCartItem,
    addToCart,
    toggleWishlist,
  } = useStorefront();

  if (!drawerMode) return null;

  return (
    <>
      <div className="cc-overlay" onClick={closeDrawer} aria-hidden="true" />
      <aside
        className="cc-drawer"
        aria-label={drawerMode === 'wish' ? 'Your wishlist' : 'Your shopping cart'}
      >
        <div className="cc-drawerhead">
          <h2>{drawerMode === 'wish' ? 'Your wishlist' : 'Your shopping cart'}</h2>
          <button
            type="button"
            className="cc-close"
            onClick={closeDrawer}
            aria-label="Close shopping panel"
          >
            <X size={18} />
          </button>
        </div>

        <div className="cc-drawerbody">
          {drawerMode === 'wish' ? (
            !wishlistAuthenticated ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <p style={{ color: 'var(--muted)' }}>
                  Sign in to your CeeCart account to save and sync your wishlist across devices.
                </p>
                <Link href="/login" className="cc-btn" onClick={closeDrawer}>
                  Sign in to view wishlist
                </Link>
              </div>
            ) : wishlist.length === 0 ? (
              <p style={{ color: 'var(--muted)' }}>
                Your wishlist is empty. Save your favourite products using the heart icon.
              </p>
            ) : (
              wishlist.map((item) => (
                <div className="cc-cartrow" key={item.productId}>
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
                    <Link
                      href={`/products/${item.slug}`}
                      onClick={closeDrawer}
                      style={{ fontWeight: 700, display: 'block' }}
                    >
                      {item.name}
                    </Link>
                    <div style={{ fontSize: '14px', fontWeight: 700 }}>
                      {formatINR(item.sellingPricePaise)}
                    </div>
                    <button
                      type="button"
                      className="cc-linkbtn"
                      onClick={() => void addToCart(item.productId)}
                      disabled={item.availableStock <= 0}
                    >
                      {item.availableStock > 0 ? 'Add to cart' : 'Out of stock'}
                    </button>
                  </div>
                  <button
                    type="button"
                    className="cc-close"
                    onClick={() => void toggleWishlist(item.productId)}
                    aria-label={`Remove ${item.name}`}
                  >
                    <X size={16} />
                  </button>
                </div>
              ))
            )
          ) : cart.items.length === 0 ? (
            <p style={{ color: 'var(--muted)' }}>
              Your cart is empty. Explore our collections to get started.
            </p>
          ) : (
            cart.items.map((item) => (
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
                  <Link
                    href={`/products/${item.slug}`}
                    onClick={closeDrawer}
                    style={{ fontWeight: 700, display: 'block' }}
                  >
                    {item.name}
                  </Link>
                  <div style={{ fontSize: '13px', color: 'var(--muted)' }}>
                    {formatINR(item.unitPricePaise)}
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
                      style={{ marginLeft: '6px', color: 'var(--muted)', fontSize: '12px' }}
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
                <strong>{formatINR(item.lineTotalPaise)}</strong>
              </div>
            ))
          )}
        </div>

        <div className="cc-drawerbottom">
          {drawerMode === 'wish' ? (
            <button
              type="button"
              className="cc-btn outline"
              style={{ width: '100%' }}
              onClick={closeDrawer}
            >
              Continue shopping
            </button>
          ) : (
            <>
              <div className="cc-total">
                <span>Subtotal</span>
                <span>{formatINR(cart.subtotalPaise)}</span>
              </div>
              <p style={{ margin: '0 0 12px', fontSize: '12px', color: 'var(--muted)' }}>
                Shipping charges and any applicable offers are calculated at checkout.
              </p>
              <div style={{ display: 'grid', gap: '8px' }}>
                <Link
                  href="/checkout"
                  onClick={closeDrawer}
                  className="cc-btn"
                  aria-disabled={cart.items.length === 0}
                  style={
                    cart.items.length === 0
                      ? { pointerEvents: 'none', opacity: 0.55 }
                      : undefined
                  }
                >
                  Proceed to checkout →
                </Link>
                <Link href="/cart" onClick={closeDrawer} className="cc-btn outline">
                  View full cart
                </Link>
              </div>
            </>
          )}
        </div>
      </aside>
    </>
  );
}
