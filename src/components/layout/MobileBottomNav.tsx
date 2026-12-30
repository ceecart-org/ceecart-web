'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Heart, Home, LayoutGrid, ShoppingCart, User } from 'lucide-react';
import { useStorefront } from '@/components/storefront/StorefrontContext';

export function MobileBottomNav() {
  const pathname = usePathname();
  const { cart, wishlist, wishlistAuthenticated, openDrawer, openAuthModal } = useStorefront();

  const isHome = pathname === '/';
  const isCategory = pathname.startsWith('/categories');
  const isAccount = pathname.startsWith('/account') || pathname.startsWith('/login') || pathname.startsWith('/register');

  return (
    <nav className="cc-bottom-nav" aria-label="Mobile bottom navigation">
      <Link href="/" className={`cc-bottom-item ${isHome ? 'active' : ''}`}>
        <Home size={20} strokeWidth={2} />
        <span>Home</span>
      </Link>

      <Link href="/categories" className={`cc-bottom-item ${isCategory ? 'active' : ''}`}>
        <LayoutGrid size={20} strokeWidth={2} />
        <span>Category</span>
      </Link>

      <button
        type="button"
        className="cc-bottom-cart"
        onClick={() => openDrawer('cart')}
        aria-label="Open cart"
      >
        <span className="cc-bottom-cart-pill">
          <ShoppingCart size={21} strokeWidth={2.1} />
          {cart.itemCount > 0 ? <span className="cc-bottom-badge">{cart.itemCount}</span> : null}
        </span>
        <span>Cart</span>
      </button>

      <button
        type="button"
        className="cc-bottom-item"
        onClick={() => openDrawer('wish')}
        aria-label="Open favorites"
      >
        <span className="cc-bottom-icon-wrap">
          <Heart size={20} strokeWidth={2} />
          {wishlist.length > 0 ? <span className="cc-bottom-badge">{wishlist.length}</span> : null}
        </span>
        <span>Favorite</span>
      </button>

      {wishlistAuthenticated ? (
        <Link href="/account" className={`cc-bottom-item ${isAccount ? 'active' : ''}`}>
          <User size={20} strokeWidth={2} />
          <span>Profile</span>
        </Link>
      ) : (
        <button
          type="button"
          className={`cc-bottom-item ${isAccount ? 'active' : ''}`}
          onClick={() => openAuthModal('login')}
        >
          <User size={20} strokeWidth={2} />
          <span>Profile</span>
        </button>
      )}
    </nav>
  );
}
