import { getServerEnv } from '@/config/env';
import { ForbiddenError } from '@/lib/utils/errors';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Verifies that state-changing browser requests originate from the same origin
 * as APP_URL or the request's Host header, mitigating cross-site request forgery.
 */
export function verifyCsrfOrigin(request: Request): void {
  if (SAFE_METHODS.has(request.method.toUpperCase())) return;

  const originHeader = request.headers.get('origin');
  const refererHeader = request.headers.get('referer');

  // If neither Origin nor Referer is present on a browser-like fetch, reject unless explicitly non-browser
  const sourceHeader = originHeader ?? refererHeader;
  if (!sourceHeader) {
    throw new ForbiddenError('Missing request origin for state-changing operation');
  }

  let sourceOrigin: string;
  try {
    sourceOrigin = new URL(sourceHeader).origin;
  } catch {
    throw new ForbiddenError('Invalid request origin');
  }

  const allowedOrigins = new Set<string>();
  try {
    allowedOrigins.add(new URL(getServerEnv().APP_URL).origin);
  } catch {
    // Ignore malformed APP_URL fallback
  }

  const host = request.headers.get('host');
  if (host) {
    allowedOrigins.add(`https://${host}`);
    allowedOrigins.add(`http://${host}`);
  }

  if (!allowedOrigins.has(sourceOrigin)) {
    throw new ForbiddenError('Cross-origin request rejected');
  }
}
