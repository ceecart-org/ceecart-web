import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'About CeeCart',
  description: 'Learn more about CeeCart Megastore, our mission, and everyday value.',
};

export default function AboutPage() {
  return (
    <main className="wrap" style={{ paddingTop: '28px', maxWidth: '880px' }}>
      <div className="cc-card" style={{ display: 'grid', gap: '14px' }}>
        <h1 style={{ margin: 0, fontSize: '28px', fontWeight: 800 }}>About CeeCart Megastore</h1>
        <p style={{ margin: 0, color: 'var(--muted)' }}>
          CeeCart Megastore is built to bring everyday essentials, fashion, home &amp; kitchen
          needs, electronics, kids &amp; toys, and personal care together in one reliable online
          storefront — with no minimum order quantity.
        </p>
        <p style={{ margin: 0, color: 'var(--muted)' }}>
          Every product listing, price, and inventory count on CeeCart is managed directly in our
          store database to ensure accurate availability and transparent pricing in INR.
        </p>
        <div>
          <Link href="/products" className="cc-btn">
            Explore our products →
          </Link>
        </div>
      </div>
    </main>
  );
}
