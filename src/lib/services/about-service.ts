import 'server-only';
import type { RowDataPacket } from 'mysql2/promise';
import { executeWrite, queryOne } from '@/lib/db/query';
import { buildCloudinaryImageUrl, getCloudinaryConfig } from '@/lib/integrations/cloudinary';

export interface AboutPageContent {
  heroKicker: string;
  heroTitle: string;
  heroSubtitle: string;
  storyHeading: string;
  storyBody: string;
  missionTitle: string;
  missionBody: string;
  visionTitle: string;
  visionBody: string;
  imagePublicId: string | null;
  imageUrl: string | null;
  seoTitle: string;
  seoDescription: string;
}

interface AboutSettingsRow extends RowDataPacket {
  id: number;
  hero_kicker: string;
  hero_title: string;
  hero_subtitle: string;
  story_heading: string;
  story_body: string;
  mission_title: string;
  mission_body: string;
  vision_title: string;
  vision_body: string;
  image_public_id: string | null;
  image_url: string | null;
  seo_title: string;
  seo_description: string;
}

export const DEFAULT_ABOUT_CONTENT: AboutPageContent = {
  heroKicker: 'OUR STORY & PROMISE',
  heroTitle: 'Everyday Essentials, Elevated for Modern Indian Homes',
  heroSubtitle:
    'CeeCart Megastore brings curated fashion, home & kitchen, electronics, toys, and lifestyle finds together with transparent INR pricing and reliable doorstep delivery.',
  storyHeading: 'Built Around Quality, Value & Convenience',
  storyBody:
    'At CeeCart Megastore, we believe shopping for everyday essentials should feel effortless, trustworthy, and rewarding. Instead of overwhelming you with cluttered listings, we carefully curate practical, stylish, and durable products across every major home and lifestyle department.\n\nFrom smart electronics and ergonomic accessories to home organization, stationery, and family favorites, every product in our catalog is tracked with real-time inventory, honest pricing in INR, and free doorstep delivery on orders of ₹399 and above.',
  missionTitle: 'Our Mission',
  missionBody:
    'To make high-utility, well-crafted everyday products accessible across India with transparent pricing, verified stock, and secure online & COD advance checkout.',
  visionTitle: 'Our Vision',
  visionBody:
    'To become India’s most trusted neighborhood-to-national megastore for dependable daily essentials, thoughtful gifting, and seamless customer care.',
  imagePublicId: null,
  imageUrl: null,
  seoTitle: 'About CeeCart Megastore | Everyday Essentials, Fashion & Home Store',
  seoDescription:
    'Discover CeeCart Megastore — our story, mission, quality standards, free delivery above ₹399, and secure PayU & COD shopping across India.',
};

async function ensureAboutTable(): Promise<void> {
  await executeWrite(
    `CREATE TABLE IF NOT EXISTS about_page_settings (
       id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
       hero_kicker VARCHAR(80) NOT NULL,
       hero_title VARCHAR(200) NOT NULL,
       hero_subtitle VARCHAR(400) NOT NULL,
       story_heading VARCHAR(200) NOT NULL,
       story_body TEXT NOT NULL,
       mission_title VARCHAR(120) NOT NULL,
       mission_body VARCHAR(500) NOT NULL,
       vision_title VARCHAR(120) NOT NULL,
       vision_body VARCHAR(500) NOT NULL,
       image_public_id VARCHAR(255) NULL,
       image_url VARCHAR(512) NULL,
       seo_title VARCHAR(160) NOT NULL,
       seo_description VARCHAR(320) NOT NULL,
       updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
     )`,
  );
}

function resolveAboutImageUrl(publicId: string | null, fallbackUrl: string | null): string | null {
  if (publicId && getCloudinaryConfig().configured) {
    return buildCloudinaryImageUrl(publicId, 1200);
  }
  return fallbackUrl;
}

export async function getAboutPageContent(): Promise<AboutPageContent> {
  try {
    const row = await queryOne<AboutSettingsRow>(
      'SELECT * FROM about_page_settings WHERE id = 1 LIMIT 1',
    );
    if (!row) return DEFAULT_ABOUT_CONTENT;
    return {
      heroKicker: row.hero_kicker || DEFAULT_ABOUT_CONTENT.heroKicker,
      heroTitle: row.hero_title || DEFAULT_ABOUT_CONTENT.heroTitle,
      heroSubtitle: row.hero_subtitle || DEFAULT_ABOUT_CONTENT.heroSubtitle,
      storyHeading: row.story_heading || DEFAULT_ABOUT_CONTENT.storyHeading,
      storyBody: row.story_body || DEFAULT_ABOUT_CONTENT.storyBody,
      missionTitle: row.mission_title || DEFAULT_ABOUT_CONTENT.missionTitle,
      missionBody: row.mission_body || DEFAULT_ABOUT_CONTENT.missionBody,
      visionTitle: row.vision_title || DEFAULT_ABOUT_CONTENT.visionTitle,
      visionBody: row.vision_body || DEFAULT_ABOUT_CONTENT.visionBody,
      imagePublicId: row.image_public_id,
      imageUrl: resolveAboutImageUrl(row.image_public_id, row.image_url),
      seoTitle: row.seo_title || DEFAULT_ABOUT_CONTENT.seoTitle,
      seoDescription: row.seo_description || DEFAULT_ABOUT_CONTENT.seoDescription,
    };
  } catch {
    return DEFAULT_ABOUT_CONTENT;
  }
}

export async function saveAboutPageContent(input: {
  heroKicker: string;
  heroTitle: string;
  heroSubtitle: string;
  storyHeading: string;
  storyBody: string;
  missionTitle: string;
  missionBody: string;
  visionTitle: string;
  visionBody: string;
  imagePublicId?: string | null;
  seoTitle: string;
  seoDescription: string;
}): Promise<AboutPageContent> {
  await ensureAboutTable();
  const cleanPublicId = input.imagePublicId?.trim() || null;
  const imageUrl = cleanPublicId ? resolveAboutImageUrl(cleanPublicId, null) : null;

  await executeWrite(
    `INSERT INTO about_page_settings (
       id, hero_kicker, hero_title, hero_subtitle, story_heading, story_body,
       mission_title, mission_body, vision_title, vision_body,
       image_public_id, image_url, seo_title, seo_description
     ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       hero_kicker = VALUES(hero_kicker),
       hero_title = VALUES(hero_title),
       hero_subtitle = VALUES(hero_subtitle),
       story_heading = VALUES(story_heading),
       story_body = VALUES(story_body),
       mission_title = VALUES(mission_title),
       mission_body = VALUES(mission_body),
       vision_title = VALUES(vision_title),
       vision_body = VALUES(vision_body),
       image_public_id = VALUES(image_public_id),
       image_url = VALUES(image_url),
       seo_title = VALUES(seo_title),
       seo_description = VALUES(seo_description)`,
    [
      input.heroKicker.trim(),
      input.heroTitle.trim(),
      input.heroSubtitle.trim(),
      input.storyHeading.trim(),
      input.storyBody.trim(),
      input.missionTitle.trim(),
      input.missionBody.trim(),
      input.visionTitle.trim(),
      input.visionBody.trim(),
      cleanPublicId,
      imageUrl,
      input.seoTitle.trim(),
      input.seoDescription.trim(),
    ],
  );

  return getAboutPageContent();
}
