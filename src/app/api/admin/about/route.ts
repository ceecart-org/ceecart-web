import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import { requireAdmin } from '@/lib/security/rbac';
import { getAboutPageContent, saveAboutPageContent } from '@/lib/services/about-service';
import { recordAuditLog } from '@/lib/services/audit-service';
import { toErrorResponse } from '@/lib/utils/errors';

const AboutSchema = z.object({
  heroKicker: z.string().trim().min(2).max(80),
  heroTitle: z.string().trim().min(4).max(200),
  heroSubtitle: z.string().trim().min(10).max(400),
  storyHeading: z.string().trim().min(4).max(200),
  storyBody: z.string().trim().min(10).max(5000),
  missionTitle: z.string().trim().min(2).max(120),
  missionBody: z.string().trim().min(10).max(500),
  visionTitle: z.string().trim().min(2).max(120),
  visionBody: z.string().trim().min(10).max(500),
  imagePublicId: z.string().trim().max(255).optional().nullable(),
  seoTitle: z.string().trim().min(4).max(160),
  seoDescription: z.string().trim().min(10).max(320),
});

export async function GET() {
  try {
    await requireAdmin();
    const content = await getAboutPageContent();
    return NextResponse.json({ ok: true, data: content }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PUT(request: Request) {
  try {
    verifyCsrfOrigin(request);
    const admin = await requireAdmin();
    const body = AboutSchema.parse(await request.json());
    const saved = await saveAboutPageContent(body);

    await recordAuditLog({
      actorType: 'admin',
      actorId: admin.id,
      action: 'about_page_updated',
      entityType: 'about_page_settings',
      entityId: '1',
      metadata: { hasImage: Boolean(saved.imagePublicId) },
    });

    return NextResponse.json({ ok: true, data: saved }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
