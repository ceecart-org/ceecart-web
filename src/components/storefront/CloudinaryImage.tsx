'use client';

import Image, { type ImageProps } from 'next/image';

function passthroughCloudinaryLoader({ src }: { src: string }): string {
  return src;
}

/**
 * Renders pre-optimized Cloudinary URLs via `next/image` without double-proxying
 * through Next.js image optimization, preserving free-tier transformation limits.
 */
export function CloudinaryImage({ alt, ...props }: Omit<ImageProps, 'loader'>) {
  return <Image {...props} alt={alt} loader={passthroughCloudinaryLoader} />;
}
