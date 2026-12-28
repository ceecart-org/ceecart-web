import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy Policy | CeeCart Megastore',
  description:
    'Learn how CeeCart Megastore collects, protects, and uses your personal data, session cookies, and PayU payment information.',
  alternates: { canonical: '/privacy' },
  openGraph: {
    title: 'Privacy Policy | CeeCart Megastore',
    description:
      'Transparent data protection, Argon2id password security, and secure PayU checkout practices at CeeCart Megastore.',
    type: 'website',
    url: '/privacy',
  },
};

const POLICY_SECTIONS = [
  {
    id: 'collection',
    title: '1. Information We Collect',
    body: 'We collect only the details needed to process and deliver your order — such as your name, email address, phone number, delivery address, and cart items. Guest shoppers can check out without creating an account.',
  },
  {
    id: 'usage',
    title: '2. How We Use Your Data',
    body: 'Your information is used solely to confirm orders, calculate shipping and COD advance amounts, deliver shipments, and send essential transactional emails such as order updates and password resets.',
  },
  {
    id: 'payments',
    title: '3. Payment & PayU Security',
    body: 'All online payments and COD advance payments are processed securely through PayU. CeeCart never stores card numbers, CVV, UPI PINs, or net-banking credentials, and every payment callback is verified with SHA-512 signatures.',
  },
  {
    id: 'security',
    title: '4. Passwords & Essential Cookies',
    body: 'Customer passwords are encrypted with Argon2id hashing. We use essential HTTP-only and SameSite cookies strictly to keep your cart, wishlist, and active session working safely.',
  },
  {
    id: 'rights',
    title: '5. Your Control & Support',
    body: 'You can update your profile or saved addresses anytime in your Account dashboard, or contact our support team for data correction or deletion requests.',
  },
];

export default function PrivacyPage() {
  return (
    <main className="wrap" style={{ paddingTop: '28px', paddingBottom: '52px', maxWidth: '920px' }}>
      <section className="cc-policy-hero" style={{ marginBottom: '20px' }}>
        <span className="cc-about-badge">PRIVACY &amp; DATA PROTECTION</span>
        <h1>Privacy Policy</h1>
        <p className="cc-about-lead">
          Simple, transparent protection for your personal details, orders, and payments on CeeCart
          Megastore.
        </p>
      </section>

      <section className="cc-card cc-policy-body">
        {POLICY_SECTIONS.map((sec) => (
          <article key={sec.id} id={sec.id} className="cc-policy-section">
            <h2>{sec.title}</h2>
            <p>{sec.body}</p>
          </article>
        ))}

        <div className="cc-policy-cta">
          <div>
            <strong>Have a privacy question?</strong>
            <p>Reach out to our support team for any data or account assistance.</p>
          </div>
          <Link href="/contact" className="cc-btn">
            Contact support →
          </Link>
        </div>
      </section>
    </main>
  );
}
