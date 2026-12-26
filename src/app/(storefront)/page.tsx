import Link from 'next/link';
import { LayoutGrid, Package } from 'lucide-react';
import {
  getCachedActiveBanners,
  getCachedActiveFaqs,
  getCachedActiveOffers,
  getCachedHomeProducts,
  getCachedUnder299Check,
  getCachedVisibleCategories,
} from '@/lib/services/storefront-cache';
import { HeroCarousel } from '@/components/storefront/HeroCarousel';
import { CategorySlider } from '@/components/storefront/CategorySlider';
import { CloudinaryImage } from '@/components/storefront/CloudinaryImage';
import { ProductCard } from '@/components/storefront/ProductCard';
import { ContactForm } from '@/components/storefront/ContactForm';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [banners, categories, offers, faqs, allProductsRes, under299Res] = await Promise.all([
    getCachedActiveBanners().catch(() => []),
    getCachedVisibleCategories().catch(() => []),
    getCachedActiveOffers().catch(() => []),
    getCachedActiveFaqs().catch(() => []),
    getCachedHomeProducts().catch(() => ({
      items: [],
      total: 0,
      page: 1,
      limit: 24,
    })),
    getCachedUnder299Check().catch(() => ({
      items: [],
      total: 0,
      page: 1,
      limit: 1,
    })),
  ]);

  const topCategories = categories.filter((c) => c.parentId === null);
  const popularCategories = topCategories.slice(0, 4);
  const newArrivals = allProductsRes.items.slice(0, 5);
  const homeCatalogProducts = allProductsRes.items.slice(0, 20);
  const hasUnder299 = under299Res.total > 0;

  return (
    <main id="top" className="wrap">
      {banners.length > 0 ? (
        <div className="cc-hero-layout no-sidebar">
          <HeroCarousel banners={banners} />
        </div>
      ) : null}

      {topCategories.length > 0 ? (
        <section className="cc-section" id="categories">
          <div className="cc-section-head">
            <div>
              <h2>Shop by category</h2>
              <p className="cc-hide-mobile">Everything you need, all in one place.</p>
            </div>
            <Link className="cc-linkbtn" href="/categories">
              <span className="cc-hide-mobile">View all categories →</span>
              <span className="cc-show-mobile">View all →</span>
            </Link>
          </div>
          <CategorySlider categories={topCategories} />
        </section>
      ) : null}

      <section className="cc-section" id="new">
        <div className="cc-section-head">
          <div>
            <h2>New arrivals</h2>
            <p>Fresh finds to make your everyday better.</p>
          </div>
          <Link className="cc-linkbtn" href="/products">
            See all →
          </Link>
        </div>
        {newArrivals.length === 0 ? (
          <div className="cc-empty">
            <Package size={36} color="var(--green)" style={{ margin: '0 auto' }} />
            <h3>Storefront catalog is ready</h3>
            <p>
              No active products have been published yet. Once products are added to TiDB, new
              arrivals will appear here.
            </p>
          </div>
        ) : (
          <div className="cc-products">
            {newArrivals.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {offers.length > 0 ? (
        <section className="cc-section" id="offers">
          <div className="cc-section-head">
            <div>
              <h2>More reasons to shop</h2>
              <p>Discover our featured retail offers.</p>
            </div>
            <Link className="cc-linkbtn" href="/products?deals=true">
              All offers →
            </Link>
          </div>
          <div className="cc-offergrid">
            {offers.slice(0, 3).map((offer) => {
              const hasText = Boolean(
                offer.tag.trim() || offer.heading.trim() || offer.description.trim(),
              );
              const hasButton = Boolean(offer.buttonText.trim() && offer.buttonUrl.trim());
              const variantClass =
                offer.variant === 'accent' ? 'accent' : offer.variant === 'deep' ? 'deep' : '';

              if (offer.imageUrl && !hasText) {
                return (
                  <div key={offer.id} className="cc-offer image-only">
                    {offer.buttonUrl.trim() ? (
                      <Link href={offer.buttonUrl} style={{ display: 'block', width: '100%', height: '100%' }}>
                        <CloudinaryImage
                          src={offer.imageUrl}
                          alt="Promotional offer"
                          width={800}
                          height={400}
                          sizes="(max-width: 760px) 100vw, 480px"
                          style={{ width: '100%', height: '100%', objectFit: 'fill', display: 'block' }}
                        />
                      </Link>
                    ) : (
                      <CloudinaryImage
                        src={offer.imageUrl}
                        alt="Promotional offer"
                        width={800}
                        height={400}
                        sizes="(max-width: 760px) 100vw, 480px"
                        style={{ width: '100%', height: '100%', objectFit: 'fill', display: 'block' }}
                      />
                    )}
                    {hasButton ? (
                      <Link className="cc-btn light cc-offer-float-btn" href={offer.buttonUrl}>
                        {offer.buttonText} →
                      </Link>
                    ) : null}
                  </div>
                );
              }

              return (
                <div key={offer.id} className={`cc-offer ${variantClass}`}>
                  {offer.imageUrl ? (
                    <CloudinaryImage
                      src={offer.imageUrl}
                      alt={offer.heading || 'Promotional offer'}
                      fill
                      sizes="(max-width: 760px) 100vw, 480px"
                      style={{ objectFit: 'cover', opacity: 0.25 }}
                    />
                  ) : null}
                  <div style={{ position: 'relative', zIndex: 1 }}>
                    {offer.tag.trim() ? <span className="cc-tag">{offer.tag}</span> : null}
                    {offer.heading.trim() ? <h3>{offer.heading}</h3> : null}
                    {offer.description.trim() ? <p>{offer.description}</p> : null}
                  </div>
                  {hasButton ? (
                    <Link
                      className="cc-btn light"
                      href={offer.buttonUrl}
                      style={{ alignSelf: 'flex-start', position: 'relative', zIndex: 1 }}
                    >
                      {offer.buttonText} →
                    </Link>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {popularCategories.length > 0 ? (
        <section className="cc-section">
          <div className="cc-section-head">
            <div>
              <h2>Popular categories</h2>
              <p>Explore the collections shoppers love to browse.</p>
            </div>
            <Link className="cc-linkbtn" href="/products">
              Explore more →
            </Link>
          </div>
          <div className="cc-popular">
            {popularCategories.map((cat) => (
              <Link key={cat.id} className="cc-pop" href={`/categories/${cat.slug}`}>
                <div className="cc-pop-thumb" style={{ position: 'relative' }}>
                  {cat.imageUrl ? (
                    <CloudinaryImage
                      src={cat.imageUrl}
                      alt={cat.name}
                      fill
                      sizes="(max-width: 760px) 45vw, 320px"
                      style={{ objectFit: 'contain', padding: '8px' }}
                    />
                  ) : (
                    <LayoutGrid size={40} color="var(--green)" strokeWidth={1.5} />
                  )}
                </div>
                <h4>{cat.name}</h4>
                <span>Explore collection →</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {hasUnder299 ? (
        <section className="cc-section cc-shopstrip">
          <div>
            <h3>Little things. Big savings.</h3>
            <p>Make your wishlist a reality with everyday finds under ₹299.</p>
          </div>
          <Link className="cc-btn light" href="/products?maxPricePaise=29900">
            Shop under ₹299 →
          </Link>
        </section>
      ) : null}

      <section className="cc-section cc-home-catalog" id="catalog">
        <div className="cc-section-head">
          <div>
            <h2>All products</h2>
            <p>Everything you need for everyday living.</p>
          </div>
          <Link className="cc-linkbtn" href="/shop">
            View all →
          </Link>
        </div>
        {homeCatalogProducts.length === 0 ? (
          <div className="cc-empty">
            <Package size={36} color="var(--green)" style={{ margin: '0 auto' }} />
            <h3>No products available</h3>
            <p>Once active products are published in TiDB, they will appear here.</p>
          </div>
        ) : (
          <>
            <div className="cc-products">
              {homeCatalogProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: '24px' }}>
              <Link className="cc-btn" href="/shop">
                View all products →
              </Link>
            </div>
          </>
        )}
      </section>

      <section className="cc-section cc-faq-contact">
        <div className="cc-panel" id="faq">
          <h2>Frequently asked questions</h2>
          <p>Helpful answers for a smoother shopping experience.</p>
          {faqs.length === 0 ? (
            <p style={{ color: 'var(--muted)', marginTop: '12px' }}>
              No FAQs have been published yet. Visit our{' '}
              <Link href="/shipping-returns" style={{ color: 'var(--green)', fontWeight: 700 }}>
                Shipping &amp; Returns
              </Link>{' '}
              page or send us an enquiry.
            </p>
          ) : (
            faqs.map((faq) => (
              <details key={faq.id} open={faq.isDefaultOpen}>
                <summary>{faq.question}</summary>
                <p>{faq.answer}</p>
              </details>
            ))
          )}
        </div>

        <div className="cc-panel" id="contact">
          <h2>Contact us</h2>
          <p>Questions about a product, an order or a return? Tell us how we can help.</p>
          <ContactForm />
        </div>
      </section>
    </main>
  );
}
