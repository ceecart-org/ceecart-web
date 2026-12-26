'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';

type FooterGroup = 'shop' | 'care' | 'company';

export function StoreFooter() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [openGroup, setOpenGroup] = useState<FooterGroup | null>(null);

  const toggleGroup = (group: FooterGroup) => {
    setOpenGroup((prev) => (prev === group ? null : group));
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;

    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/storefront/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmed }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        setFeedback({
          type: 'error',
          text: json.error?.message ?? 'Subscription could not be completed.',
        });
        return;
      }
      setFeedback({
        type: 'success',
        text: json.message ?? 'Thank you for subscribing.',
      });
      setEmail('');
    } catch {
      setFeedback({
        type: 'error',
        text: 'Network error. Please try again later.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <section className="cc-newsletter" aria-label="Newsletter subscription">
        <div className="wrap">
          <div>
            <h3>Good finds, straight to your inbox.</h3>
            <p>Sign up for new arrivals, exclusive offers and shopping inspiration.</p>
          </div>
          <div style={{ flex: 1, maxWidth: '460px', width: '100%' }}>
            <form onSubmit={handleSubscribe}>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-label="Email for newsletter"
                required
                placeholder="Enter your email address"
                disabled={submitting}
              />
              <button className="cc-btn" type="submit" disabled={submitting}>
                {submitting ? 'Subscribing...' : 'Subscribe'}
              </button>
            </form>
            {feedback ? (
              <p
                role="status"
                style={{
                  marginTop: '8px',
                  fontSize: '13px',
                  fontWeight: 600,
                  color: feedback.type === 'success' ? '#d6f282' : '#ffd8d6',
                }}
              >
                {feedback.text}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <footer className="cc-footer">
        <div className="wrap">
          <div className="cc-footgrid">
            <div className="cc-footbrand">
              <div className="cc-footlogo">
                <Image
                  src="/images/ceecart-logo.png"
                  alt="Ceecart Megastore"
                  width={155}
                  height={40}
                />
              </div>
              <p style={{ marginTop: '14px', maxWidth: '300px', lineHeight: 1.6, fontSize: '13.5px' }}>
                Your destination for fashion, home, lifestyle and everyday essentials. Discover
                more, shop smarter and find something for everyone.
              </p>
            </div>

            <div className={`cc-footcol ${openGroup === 'shop' ? 'is-open' : ''}`}>
              <button
                type="button"
                className="cc-foot-toggle"
                aria-expanded={openGroup === 'shop'}
                onClick={() => toggleGroup('shop')}
              >
                <span>Shop</span>
                <ChevronDown size={16} className="cc-foot-chevron" />
              </button>
              <div className="cc-foot-links">
                <Link href="/categories">All categories</Link>
                <Link href="/products?sort=default">New arrivals</Link>
                <Link href="/products?deals=true">Special offers</Link>
                <Link href="/shop">All products</Link>
              </div>
            </div>

            <div className={`cc-footcol ${openGroup === 'care' ? 'is-open' : ''}`}>
              <button
                type="button"
                className="cc-foot-toggle"
                aria-expanded={openGroup === 'care'}
                onClick={() => toggleGroup('care')}
              >
                <span>Customer care</span>
                <ChevronDown size={16} className="cc-foot-chevron" />
              </button>
              <div className="cc-foot-links">
                <Link href="/contact">Contact us</Link>
                <Link href="/#faq">FAQs</Link>
                <Link href="/shipping-returns">Delivery &amp; returns</Link>
                <Link href="/orders/track">Track an order</Link>
              </div>
            </div>

            <div className={`cc-footcol ${openGroup === 'company' ? 'is-open' : ''}`}>
              <button
                type="button"
                className="cc-foot-toggle"
                aria-expanded={openGroup === 'company'}
                onClick={() => toggleGroup('company')}
              >
                <span>Ceecart</span>
                <ChevronDown size={16} className="cc-foot-chevron" />
              </button>
              <div className="cc-foot-links">
                <Link href="/about">About Ceecart</Link>
                <Link href="/privacy">Privacy policy</Link>
                <Link href="/terms">Terms &amp; conditions</Link>
                <p style={{ margin: '8px 0 0', fontSize: '13px', opacity: 0.85 }}>
                  India · Prices in INR
                </p>
              </div>
            </div>
          </div>

          <div className="cc-copyright">
            <span>© {new Date().getFullYear()} Ceecart Megastore. All rights reserved.</span>
            <span>Secure shopping · Prices inclusive of applicable terms</span>
          </div>
        </div>
      </footer>
    </>
  );
}
