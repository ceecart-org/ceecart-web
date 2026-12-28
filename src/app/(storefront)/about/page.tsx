import type { Metadata } from 'next';
import Link from 'next/link';
import { Award, CheckCircle2, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { getAboutPageContent } from '@/lib/services/about-service';
import { CloudinaryImage } from '@/components/storefront/CloudinaryImage';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const about = await getAboutPageContent();
  return {
    title: about.seoTitle,
    description: about.seoDescription,
    alternates: { canonical: '/about' },
    openGraph: {
      title: about.seoTitle,
      description: about.seoDescription,
      type: 'website',
      url: '/about',
      ...(about.imageUrl ? { images: [{ url: about.imageUrl, alt: about.storyHeading }] } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: about.seoTitle,
      description: about.seoDescription,
      ...(about.imageUrl ? { images: [about.imageUrl] } : {}),
    },
  };
}

export default async function AboutPage() {
  const about = await getAboutPageContent();
  const paragraphs = about.storyBody
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    name: about.seoTitle,
    description: about.seoDescription,
    mainEntity: {
      '@type': 'Organization',
      name: 'CeeCart Megastore',
      url: '/about',
      ...(about.imageUrl ? { image: about.imageUrl } : {}),
    },
  };

  return (
    <main className="wrap" style={{ paddingTop: '28px', paddingBottom: '52px' }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Editorial Hero + Brand Showcase */}
      <section className="cc-about-hero-pro">
        <div className="cc-about-hero-copy">
          <span className="cc-about-badge">{about.heroKicker}</span>
          <h1>{about.heroTitle}</h1>
          <p className="cc-about-lead">{about.heroSubtitle}</p>

          <div className="cc-about-actions">
            <Link href="/shop" className="cc-btn">
              Explore our products →
            </Link>
            <Link href="/categories" className="cc-btn outline">
              Browse categories
            </Link>
          </div>

          <div className="cc-about-stats">
            <div>
              <strong>₹399+</strong>
              <span>Free delivery across India</span>
            </div>
            <div>
              <strong>100%</strong>
              <span>Verified stock &amp; INR pricing</span>
            </div>
            <div>
              <strong>PayU &amp; COD</strong>
              <span>Secure online &amp; advance pay</span>
            </div>
          </div>
        </div>

        <div className="cc-about-media">
          {about.imageUrl ? (
            <CloudinaryImage
              src={about.imageUrl}
              alt={about.storyHeading}
              fill
              priority
              sizes="(max-width: 900px) 100vw, 560px"
              style={{ objectFit: 'cover' }}
            />
          ) : (
            <div className="cc-about-media-fallback">
              <Sparkles size={40} color="var(--green)" />
              <strong>CeeCart Megastore</strong>
              <span>Curated everyday essentials across India</span>
            </div>
          )}
        </div>
      </section>

      {/* Brand Story */}
      <section className="cc-about-story-card">
        <div className="cc-about-story-label">WHO WE ARE</div>
        <h2>{about.storyHeading}</h2>
        <div className="cc-about-story-cols">
          {paragraphs.map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>
      </section>

      {/* Core Pillars */}
      <section className="cc-section" aria-label="Why shop with CeeCart">
        <div className="cc-about-pillars">
          <div className="cc-about-pillar">
            <div className="cc-benefit-icon">
              <Award size={20} />
            </div>
            <h3>Curated Quality</h3>
            <p>Every item is handpicked for everyday utility, durability, and value.</p>
          </div>
          <div className="cc-about-pillar">
            <div className="cc-benefit-icon">
              <CheckCircle2 size={20} />
            </div>
            <h3>Transparent INR Pricing</h3>
            <p>Honest MRP comparisons, real-time stock, and zero hidden charges.</p>
          </div>
          <div className="cc-about-pillar">
            <div className="cc-benefit-icon">
              <Truck size={20} />
            </div>
            <h3>Free Delivery Above ₹399</h3>
            <p>Reliable doorstep shipping across India with free delivery on orders ₹399+.</p>
          </div>
          <div className="cc-about-pillar">
            <div className="cc-benefit-icon">
              <ShieldCheck size={20} />
            </div>
            <h3>Secure PayU &amp; COD</h3>
            <p>Pay securely via UPI, cards, net banking, or COD with verified advance.</p>
          </div>
        </div>
      </section>

      {/* Mission & Vision */}
      <section className="cc-about-mv">
        <div className="cc-card">
          <h3>{about.missionTitle}</h3>
          <p>{about.missionBody}</p>
        </div>
        <div className="cc-card">
          <h3>{about.visionTitle}</h3>
          <p>{about.visionBody}</p>
        </div>
      </section>
    </main>
  );
}
