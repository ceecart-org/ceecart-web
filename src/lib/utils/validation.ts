import type { ZodSchema } from 'zod';
import { ValidationError } from '@/lib/utils/errors';

/**
 * Safely parses and validates a JSON request body against a Zod schema.
 */
export async function parseJsonBody<T>(request: Request, schema: ZodSchema<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new ValidationError('Invalid JSON payload');
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new ValidationError('Invalid request input', result.error.flatten().fieldErrors);
  }
  return result.data;
}

/**
 * Parses URL search parameters against a Zod schema.
 */
export function parseSearchParams<T>(url: URL, schema: ZodSchema<T>): T {
  const entries = Object.fromEntries(url.searchParams.entries());
  const result = schema.safeParse(entries);
  if (!result.success) {
    throw new ValidationError('Invalid query parameters', result.error.flatten().fieldErrors);
  }
  return result.data;
}
