'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronDown, ChevronRight, Heart, Menu, Package, Search, ShoppingCart, User, X } from 'lucide-react';
import type { PublicProductSummary } from '@/lib/services/storefront-service';
import { CloudinaryImage } from '@/components/storefront/CloudinaryImage';
import { useStorefront } from '@/components/storefront/StorefrontContext';
import { formatINR } from '@/lib/utils/money';

export function StoreHeader() {
  const router = useRouter();
  const { cart, wishlist, wishlistAuthenticated, openDrawer, openAuthModal } = useStorefront();
  const [query, setQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileCatsOpen, setMobileCatsOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [desktopSearchFocused, setDesktopSearchFocused] = useState(false);
  const [suggestions, setSuggestions] = useState<PublicProductSummary[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSuggestions([]);
      setLoadingSuggestions(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoadingSuggestions(true);
      try {
        const res = await fetch(
          `/api/storefront/products?q=${encodeURIComponent(trimmed)}&limit=6`,
          { signal: controller.signal },
        );
        const json = (await res.json()) as {
          ok?: boolean;
          data?: { items?: PublicProductSummary[] };
        };
        if (json.ok && json.data?.items) {
          setSuggestions(json.data.items);
        }
      } catch {
        // Ignore aborted requests
      } finally {
        setLoadingSuggestions(false);
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    setMobileSearchOpen(false);
    setDesktopSearchFocused(false);
    if (!trimmed) {
      router.push('/shop');
      return;
    }
    router.push(`/search?q=${encodeURIComponent(trimmed)}`);
  };

  const renderSuggestions = (onPick: () => void) => {
    const trimmed = query.trim();
    if (!trimmed) return null;

    return (
      <div className="cc-search-results" role="listbox" aria-label="Search suggestions">
        {loadingSuggestions ? (
          <div className="cc-search-status">Searching products...</div>
        ) : suggestions.length === 0 ? (
          <div className="cc-search-status">No matching products for &ldquo;{trimmed}&rdquo;</div>
        ) : (
          <>
            {suggestions.map((item) => (
              <Link
                key={item.id}
                href={`/products/${item.slug}`}
                className="cc-search-item"
                onClick={onPick}
              >
                <div className="cc-search-thumb">
                  {item.primaryImageUrl ? (
                    <CloudinaryImage
                      src={item.primaryImageUrl}
                      alt={item.name}
                      width={42}
                      height={42}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    <Package size={18} color="var(--muted)" />
                  )}
                </div>
                <div className="cc-search-meta">
                  <strong>{item.name}</strong>
                  <small>{item.categoryName}</small>
                </div>
                <span className="cc-search-price">{formatINR(item.sellingPricePaise)}</span>
              </Link>
            ))}
            <Link
              href={`/search?q=${encodeURIComponent(trimmed)}`}
              className="cc-search-viewall"
              onClick={onPick}
            >
              View all results for &ldquo;{trimmed}&rdquo; →
            </Link>
          </>
        )}
      </div>
    );
  };

  return (
    <header className="cc-head">
      <div className="wrap cc-mainhead">
        <button
          type="button"
          className="cc-mobile-menu-btn"
          onClick={() => {
            setMobileSearchOpen(false);
            setMobileMenuOpen(true);
          }}
          aria-label="Open menu"
          aria-expanded={mobileMenuOpen}
        >
          <Menu size={24} strokeWidth={2.1} />
        </button>

        <Link className="cc-logo" href="/" aria-label="Ceecart Megastore home">
          <Image
            src="/images/ceecart-logo.png"
            alt="Ceecart Megastore"
            width={171}
            height={44}
            priority
          />
        </Link>

        <div className="cc-search-wrap">
          <form className="cc-search" onSubmit={handleSearch} role="search">
            <input
              type="search"
              value={query}
              onFocus={() => setDesktopSearchFocused(true)}
              onBlur={() => setTimeout(() => setDesktopSearchFocused(false), 160)}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search for fashion, home essentials, electronics & more..."
              aria-label="Search products"
            />
            <button type="submit">Search</button>
          </form>
          {desktopSearchFocused && query.trim().length > 0
            ? renderSuggestions(() => setDesktopSearchFocused(false))
            : null}
        </div>

        <div className="cc-actions">
          {wishlistAuthenticated ? (
            <Link className="cc-action" href="/account" aria-label="Account">
              <User size={22} strokeWidth={1.9} />
              <span>Account</span>
            </Link>
          ) : (
            <button
              type="button"
              className="cc-action"
              onClick={() => openAuthModal('login')}
              aria-label="Sign in"
            >
              <User size={22} strokeWidth={1.9} />
              <span>Account</span>
            </button>
          )}
          <button
            type="button"
            className="cc-action"
            onClick={() => openDrawer('wish')}
            aria-label="Wishlist"
          >
            <Heart size={22} strokeWidth={1.9} />
            <span>Wishlist</span>
            <span className="cc-count">{wishlist.length}</span>
          </button>
          <button
            type="button"
            className="cc-action"
            onClick={() => openDrawer('cart')}
            aria-label="Cart"
          >
            <ShoppingCart size={22} strokeWidth={1.9} />
            <span>Cart</span>
            <span className="cc-count">{cart.itemCount}</span>
          </button>
        </div>

        <button
          type="button"
          className="cc-mobile-icon-btn"
          onClick={() => setMobileSearchOpen((v) => !v)}
          aria-label="Search products"
          aria-expanded={mobileSearchOpen}
        >
          {mobileSearchOpen ? <X size={22} strokeWidth={2.1} /> : <Search size={22} strokeWidth={2.1} />}
        </button>
      </div>

      {mobileSearchOpen ? (
        <div className="cc-mobile-search-panel">
          <form className="cc-mobile-search-form" onSubmit={handleSearch} role="search">
            <Search size={17} color="var(--muted)" />
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products, categories..."
              aria-label="Search products"
            />
            <button type="submit">Go</button>
          </form>
          {renderSuggestions(() => setMobileSearchOpen(false))}
        </div>
      ) : null}

      <nav className="cc-nav" aria-label="Main categories">
        <div className="wrap">
          <Link className="cc-allcat" href="/categories">
            <Menu size={17} strokeWidth={2.1} />
            All Categories
          </Link>
          <Link href="/shop">Shop</Link>
          <Link href="/products?sort=default">New Arrivals</Link>
          <Link href="/categories/fashion">Fashion</Link>
          <Link href="/categories/home-kitchen">Home &amp; Kitchen</Link>
          <Link href="/categories/electronics">Electronics</Link>
          <Link href="/categories/kids-toys">Kids &amp; Toys</Link>
          <Link href="/categories/beauty-personal-care">Beauty &amp; Care</Link>
          <Link className="cc-sale" href="/products?deals=true">
            % Special Offers
          </Link>
        </div>
      </nav>

      {mobileMenuOpen ? (
        <div
          className="cc-mobile-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <aside className="cc-mobile-drawer" aria-label="Mobile menu">
            <div className="cc-mobile-drawer-head">
              <Image
                src="/images/ceecart-logo.png"
                alt="Ceecart Megastore"
                width={132}
                height={34}
              />
              <button
                type="button"
                className="cc-mobile-close"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
              >
                <X size={20} />
              </button>
            </div>

            {wishlistAuthenticated ? (
              <Link
                href="/account"
                className="cc-mobile-account"
                onClick={() => setMobileMenuOpen(false)}
              >
                <span className="cc-mobile-account-icon">
                  <User size={19} strokeWidth={2} />
                </span>
                <span>
                  <strong>Account</strong>
                  <small>Profile, orders &amp; addresses</small>
                </span>
                <ChevronRight size={17} color="var(--muted)" style={{ marginLeft: 'auto' }} />
              </Link>
            ) : (
              <button
                type="button"
                className="cc-mobile-account"
                style={{ width: 'calc(100% - 32px)', textAlign: 'left', cursor: 'pointer' }}
                onClick={() => {
                  setMobileMenuOpen(false);
                  openAuthModal('login');
                }}
              >
                <span className="cc-mobile-account-icon">
                  <User size={19} strokeWidth={2} />
                </span>
                <span>
                  <strong>Sign in / Create account</strong>
                  <small>Profile, orders &amp; wishlist</small>
                </span>
                <ChevronRight size={17} color="var(--muted)" style={{ marginLeft: 'auto' }} />
              </button>
            )}

            <div className="cc-mobile-links">
              <Link href="/" onClick={() => setMobileMenuOpen(false)}>
                Home
              </Link>

              <div className="cc-mobile-acc">
                <button
                  type="button"
                  className="cc-mobile-acc-trigger"
                  aria-expanded={mobileCatsOpen}
                  onClick={() => setMobileCatsOpen((v) => !v)}
                >
                  <span>All Categories</span>
                  <ChevronDown
                    size={16}
                    className={`cc-mobile-acc-chevron${mobileCatsOpen ? ' open' : ''}`}
                  />
                </button>
                {mobileCatsOpen ? (
                  <div className="cc-mobile-acc-panel">
                    <Link href="/categories" onClick={() => setMobileMenuOpen(false)}>
                      View all categories
                    </Link>
                    <Link href="/categories/fashion" onClick={() => setMobileMenuOpen(false)}>
                      Fashion
                    </Link>
                    <Link href="/categories/home-kitchen" onClick={() => setMobileMenuOpen(false)}>
                      Home &amp; Kitchen
                    </Link>
                    <Link href="/categories/electronics" onClick={() => setMobileMenuOpen(false)}>
                      Electronics
                    </Link>
                    <Link href="/categories/kids-toys" onClick={() => setMobileMenuOpen(false)}>
                      Kids &amp; Toys
                    </Link>
                    <Link
                      href="/categories/beauty-personal-care"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Beauty &amp; Care
                    </Link>
                  </div>
                ) : null}
              </div>

              <Link href="/shop" onClick={() => setMobileMenuOpen(false)}>
                Shop
              </Link>
              <Link href="/products?sort=default" onClick={() => setMobileMenuOpen(false)}>
                New Arrivals
              </Link>
              <Link
                href="/products?deals=true"
                className="cc-sale"
                onClick={() => setMobileMenuOpen(false)}
              >
                % Special Offers
              </Link>

              <div className="cc-mobile-section-label" style={{ marginTop: '14px' }}>
                Help &amp; Info
              </div>
              {wishlistAuthenticated ? (
                <Link href="/account" onClick={() => setMobileMenuOpen(false)}>
                  Account
                </Link>
              ) : (
                <button
                  type="button"
                  className="cc-mobile-link-btn"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openAuthModal('login');
                  }}
                >
                  Account
                </button>
              )}
              <Link href="/track-order" onClick={() => setMobileMenuOpen(false)}>
                Track Order
              </Link>
              <Link href="/contact" onClick={() => setMobileMenuOpen(false)}>
                Contact Us
              </Link>
              <Link href="/about" onClick={() => setMobileMenuOpen(false)}>
                About Us
              </Link>
            </div>
          </aside>
        </div>
      ) : null}
    </header>
  );
}
