import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  createCloudinaryUploadSignature,
  getCloudinaryConfig,
} from '@/lib/integrations/cloudinary';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';
import { requireAdmin } from '@/lib/security/rbac';
import { toErrorResponse } from '@/lib/utils/errors';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);
const MAX_PRODUCT_CATEGORY_BYTES = 2 * 1024 * 1024; // 2 MB after client <1MB compression
const MAX_BANNER_BYTES = 10 * 1024 * 1024; // 10 MB original quality for hero banners

const SignRequestSchema = z
  .object({
    folderType: z.enum(['products', 'categories', 'banners', 'offers']),
    mimeType: z.string().refine((v) => ALLOWED_MIME_TYPES.has(v), {
      message: 'Only JPG, PNG, WebP, and AVIF images are allowed',
    }),
    fileSize: z.number().int().positive(),
  })
  .superRefine((data, ctx) => {
    const isBanner = data.folderType === 'banners' || data.folderType === 'offers';
    const max = isBanner ? MAX_BANNER_BYTES : MAX_PRODUCT_CATEGORY_BYTES;
    if (data.fileSize > max) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['fileSize'],
        message: isBanner
          ? 'Banner image must be 10 MB or smaller'
          : 'Image must be 2 MB or smaller',
      });
    }
  });

export async function POST(request: Request) {
  try {
    verifyCsrfOrigin(request);
    const admin = await requireAdmin();
    const ip = getClientIp(request);
    checkRateLimit({
      key: `admin:cloudinary:sign:${ip}:${admin.id}`,
      limit: 30,
      windowMs: 60 * 1000,
    });

    const body = SignRequestSchema.parse(await request.json());

    if (!getCloudinaryConfig().configured) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: 'CLOUDINARY_NOT_CONFIGURED',
            message:
              'Cloudinary credentials are not configured in .env.local yet. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.',
          },
        },
        { status: 503 },
      );
    }

    const signed = createCloudinaryUploadSignature(body.folderType);
    return NextResponse.json({ ok: true, data: signed }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
