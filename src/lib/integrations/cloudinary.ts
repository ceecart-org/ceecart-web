import 'server-only';
import { createHash } from 'crypto';
import { getServerEnv } from '@/config/env';

export interface CloudinaryConfig {
  configured: boolean;
  cloudName: string | null;
  uploadFolder: string;
}

export interface SignedUploadParams {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  uploadUrl: string;
}

function isPlaceholder(value: string | undefined): boolean {
  if (!value) return true;
  return value.startsWith('replace_with_') || value.includes('placeholder');
}

/**
 * Returns sanitized Cloudinary configuration status without exposing API secrets.
 */
export function getCloudinaryConfig(): CloudinaryConfig {
  const env = getServerEnv();
  const configured =
    !isPlaceholder(env.CLOUDINARY_CLOUD_NAME) &&
    !isPlaceholder(env.CLOUDINARY_API_KEY) &&
    !isPlaceholder(env.CLOUDINARY_API_SECRET);

  return {
    configured,
    cloudName: !isPlaceholder(env.CLOUDINARY_CLOUD_NAME) ? (env.CLOUDINARY_CLOUD_NAME ?? null) : null,
    uploadFolder: env.CLOUDINARY_UPLOAD_FOLDER,
  };
}

/**
 * Builds an optimized Cloudinary delivery URL with automatic format and quality.
 */
export function buildCloudinaryImageUrl(publicId: string, width?: number): string {
  const { cloudName } = getCloudinaryConfig();
  if (!cloudName) {
    throw new Error('Cloudinary cloud name is not configured.');
  }
  const transforms = width ? `f_auto,q_auto,w_${width},c_limit` : 'f_auto,q_auto';
  const cleanId = publicId.replace(/^\/+/, '');
  return `https://res.cloudinary.com/${encodeURIComponent(cloudName)}/image/upload/${transforms}/${cleanId}`;
}

function signCloudinaryParams(params: Record<string, string | number>, apiSecret: string): string {
  const sorted = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');
  return createHash('sha1').update(`${sorted}${apiSecret}`).digest('hex');
}

/**
 * Generates short-lived signed upload parameters for direct browser-to-Cloudinary
 * uploads without exposing `CLOUDINARY_API_SECRET`.
 */
export function createCloudinaryUploadSignature(
  subFolder: 'products' | 'categories' | 'banners' | 'offers',
): SignedUploadParams {
  const env = getServerEnv();
  const config = getCloudinaryConfig();
  if (
    !config.configured ||
    !config.cloudName ||
    !env.CLOUDINARY_API_KEY ||
    !env.CLOUDINARY_API_SECRET
  ) {
    throw new Error(
      'Cloudinary is not configured in .env.local. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.',
    );
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = `${config.uploadFolder.replace(/\/+$/, '')}/${subFolder}`;
  const signature = signCloudinaryParams({ folder, timestamp }, env.CLOUDINARY_API_SECRET);

  return {
    cloudName: config.cloudName,
    apiKey: env.CLOUDINARY_API_KEY,
    timestamp,
    signature,
    folder,
    uploadUrl: `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/image/upload`,
  };
}

/**
 * Deletes an image from Cloudinary when its associated record is permanently removed.
 */
export async function deleteCloudinaryAsset(publicId: string): Promise<boolean> {
  const env = getServerEnv();
  const config = getCloudinaryConfig();
  if (
    !config.configured ||
    !config.cloudName ||
    !env.CLOUDINARY_API_KEY ||
    !env.CLOUDINARY_API_SECRET ||
    !publicId.trim()
  ) {
    return false;
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signCloudinaryParams(
    { public_id: publicId, timestamp },
    env.CLOUDINARY_API_SECRET,
  );

  try {
    const body = new URLSearchParams({
      public_id: publicId,
      timestamp: String(timestamp),
      api_key: env.CLOUDINARY_API_KEY,
      signature,
    });
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/image/destroy`,
      {
        method: 'POST',
        body,
        signal: AbortSignal.timeout(8_000),
      },
    );
    return res.ok;
  } catch {
    return false;
  }
}
