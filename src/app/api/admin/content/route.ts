import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import { requireAdmin } from '@/lib/security/rbac';
import {
  createAdminFaq,
  createAdminOffer,
  deleteAdminContentItem,
  listAdminContent,
  updateAdminOffer,
} from '@/lib/services/admin-service';
import { ValidationError, toErrorResponse } from '@/lib/utils/errors';

const CreateOfferSchema = z.object({
  kind: z.literal('offer'),
  tag: z.string().trim().max(60).optional().nullable(),
  heading: z.string().trim().max(160).optional().nullable(),
  description: z.string().trim().max(320).optional().nullable(),
  buttonText: z.string().trim().max(60).optional().nullable(),
  buttonUrl: z.string().trim().max(500).optional().nullable(),
  imagePublicId: z.string().trim().max(255).optional().nullable(),
  variant: z.enum(['default', 'accent', 'deep']).default('default'),
  sortOrder: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
});

const CreateFaqSchema = z.object({
  kind: z.literal('faq'),
  question: z.string().trim().min(4).max(240),
  answer: z.string().trim().min(4).max(2000),
  sortOrder: z.coerce.number().int().default(0),
  isDefaultOpen: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

const DeleteSchema = z.object({
  kind: z.enum(['offer', 'faq']),
  id: z.coerce.number().int().positive(),
});

export async function GET() {
  try {
    await requireAdmin('settings:write');
    const data = await listAdminContent();
    return NextResponse.json({ ok: true, data }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    verifyCsrfOrigin(request);
    const admin = await requireAdmin('settings:write');
    const raw = await request.json();
    const body = z.discriminatedUnion('kind', [CreateOfferSchema, CreateFaqSchema]).parse(raw);

    if (body.kind === 'offer') {
      if (!body.imagePublicId?.trim() && !body.heading?.trim()) {
        throw new ValidationError('Please upload a promotional banner image or enter a heading.');
      }
      const id = await createAdminOffer(admin.id, body);
      return NextResponse.json({ ok: true, data: { id } }, { status: 201 });
    }
    const id = await createAdminFaq(admin.id, body);
    return NextResponse.json({ ok: true, data: { id } }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

const PatchOfferSchema = z.object({
  id: z.coerce.number().int().positive(),
  tag: z.string().trim().max(60).optional().nullable(),
  heading: z.string().trim().max(160).optional().nullable(),
  description: z.string().trim().max(320).optional().nullable(),
  buttonText: z.string().trim().max(60).optional().nullable(),
  buttonUrl: z.string().trim().max(500).optional().nullable(),
  imagePublicId: z.string().trim().max(255).optional().nullable(),
  variant: z.enum(['default', 'accent', 'deep']).optional(),
  sortOrder: z.coerce.number().int().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(request: Request) {
  try {
    verifyCsrfOrigin(request);
    const admin = await requireAdmin('settings:write');
    const body = PatchOfferSchema.parse(await request.json());
    await updateAdminOffer(admin.id, body.id, body);
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    verifyCsrfOrigin(request);
    const admin = await requireAdmin('settings:write');
    const body = DeleteSchema.parse(await request.json());
    await deleteAdminContentItem(admin.id, body.kind, body.id);
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
