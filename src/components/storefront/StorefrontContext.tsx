'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { CartView, WishlistItemView } from '@/lib/services/cart-wishlist-service';

type DrawerMode = 'cart' | 'wish' | null;
export type AuthModalMode = 'login' | 'register' | 'forgot' | null;

interface StorefrontContextValue {
  cart: CartView;
  wishlist: WishlistItemView[];
  wishlistAuthenticated: boolean;
  drawerMode: DrawerMode;
  authModalMode: AuthModalMode;
  loadingCart: boolean;
  openDrawer: (mode: 'cart' | 'wish') => void;
  closeDrawer: () => void;
  openAuthModal: (mode?: 'login' | 'register' | 'forgot') => void;
  closeAuthModal: () => void;
  addToCart: (productId: number, variantId?: number | null, quantity?: number) => Promise<void>;
  updateCartQty: (itemId: number, quantity: number) => Promise<void>;
  removeCartItem: (itemId: number) => Promise<void>;
  toggleWishlist: (productId: number) => Promise<void>;
  refreshCartAndWishlist: () => Promise<void>;
  showToast: (msg: string) => void;
}

const EMPTY_CART: CartView = { items: [], itemCount: 0, subtotalPaise: 0 };

const StorefrontContext = createContext<StorefrontContextValue | null>(null);

export function StorefrontProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartView>(EMPTY_CART);
  const [wishlist, setWishlist] = useState<WishlistItemView[]>([]);
  const [wishlistAuthenticated, setWishlistAuthenticated] = useState(false);
  const [drawerMode, setDrawerMode] = useState<DrawerMode>(null);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>(null);
  const [loadingCart, setLoadingCart] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 2800);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const refreshCartAndWishlist = useCallback(async () => {
    try {
      const [cartRes, wishRes] = await Promise.all([
        fetch('/api/storefront/cart', { cache: 'no-store' }),
        fetch('/api/storefront/wishlist', { cache: 'no-store' }),
      ]);
      if (cartRes.ok) {
        const json = (await cartRes.json()) as { ok: boolean; data?: CartView };
        if (json.ok && json.data) setCart(json.data);
      }
      if (wishRes.ok) {
        const json = (await wishRes.json()) as {
          ok: boolean;
          data?: { authenticated: boolean; items: WishlistItemView[] };
        };
        if (json.ok && json.data) {
          setWishlistAuthenticated(json.data.authenticated);
          setWishlist(json.data.items);
        }
      }
    } catch {
      // Fail gracefully without blocking initial render
    }
  }, []);

  useEffect(() => {
    void refreshCartAndWishlist();
  }, [refreshCartAndWishlist]);

  const openDrawer = useCallback((mode: 'cart' | 'wish') => {
    setDrawerMode(mode);
  }, []);

  const closeDrawer = useCallback(() => {
    setDrawerMode(null);
  }, []);

  const addToCart = useCallback(
    async (productId: number, variantId: number | null = null, quantity = 1) => {
      setLoadingCart(true);
      try {
        const res = await fetch('/api/storefront/cart', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ productId, variantId, quantity }),
        });
        const json = (await res.json()) as {
          ok: boolean;
          data?: CartView;
          error?: { message?: string };
        };
        if (!res.ok || !json.ok || !json.data) {
          showToast(json.error?.message ?? 'Could not add item to cart');
          return;
        }
        setCart(json.data);
        showToast('Added to cart');
      } catch {
        showToast('Network error while adding to cart');
      } finally {
        setLoadingCart(false);
      }
    },
    [showToast],
  );

  const updateCartQty = useCallback(
    async (itemId: number, quantity: number) => {
      setLoadingCart(true);
      try {
        const res = await fetch('/api/storefront/cart', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ itemId, quantity }),
        });
        const json = (await res.json()) as {
          ok: boolean;
          data?: CartView;
          error?: { message?: string };
        };
        if (!res.ok || !json.ok || !json.data) {
          showToast(json.error?.message ?? 'Could not update quantity');
          return;
        }
        setCart(json.data);
      } catch {
        showToast('Network error while updating cart');
      } finally {
        setLoadingCart(false);
      }
    },
    [showToast],
  );

  const removeCartItem = useCallback(
    async (itemId: number) => {
      setLoadingCart(true);
      try {
        const res = await fetch('/api/storefront/cart', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ itemId }),
        });
        const json = (await res.json()) as { ok: boolean; data?: CartView };
        if (res.ok && json.ok && json.data) {
          setCart(json.data);
        }
      } catch {
        showToast('Network error while removing item');
      } finally {
        setLoadingCart(false);
      }
    },
    [showToast],
  );

  const toggleWishlist = useCallback(
    async (productId: number) => {
      try {
        const res = await fetch('/api/storefront/wishlist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ productId }),
        });
        const json = (await res.json()) as {
          ok: boolean;
          data?: { saved: boolean; items: WishlistItemView[] };
          error?: { code?: string; message?: string };
        };
        if (res.status === 401) {
          showToast('Sign in to save items to your wishlist');
          return;
        }
        if (!res.ok || !json.ok || !json.data) {
          showToast(json.error?.message ?? 'Could not update wishlist');
          return;
        }
        setWishlistAuthenticated(true);
        setWishlist(json.data.items);
        showToast(json.data.saved ? 'Saved to wishlist' : 'Removed from wishlist');
      } catch {
        showToast('Network error while updating wishlist');
      }
    },
    [showToast],
  );

  const openAuthModal = useCallback((mode: 'login' | 'register' | 'forgot' = 'login') => {
    setDrawerMode(null);
    setAuthModalMode(mode);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalMode(null);
  }, []);

  return (
    <StorefrontContext.Provider
      value={{
        cart,
        wishlist,
        wishlistAuthenticated,
        drawerMode,
        authModalMode,
        loadingCart,
        openDrawer,
        closeDrawer,
        openAuthModal,
        closeAuthModal,
        addToCart,
        updateCartQty,
        removeCartItem,
        toggleWishlist,
        refreshCartAndWishlist,
        showToast,
      }}
    >
      {children}
      {toastMessage ? (
        <div className="cc-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      ) : null}
    </StorefrontContext.Provider>
  );
}

export function useStorefront(): StorefrontContextValue {
  const ctx = useContext(StorefrontContext);
  if (!ctx) {
    throw new Error('useStorefront must be used inside StorefrontProvider');
  }
  return ctx;
}
