import type { PoolOptions } from 'mysql2/promise';
import { z } from 'zod';

const DbEnvSchema = z.object({
  DATABASE_URL: z.string().min(1).optional(),
  DB_HOST: z.string().min(1).optional(),
  DB_PORT: z.coerce.number().int().positive().default(4000),
  DB_USER: z.string().min(1).optional(),
  DB_PASSWORD: z.string().optional(),
  DB_NAME: z.string().min(1).default('ceecart'),
  DB_SSL_REJECT_UNAUTHORIZED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  DB_POOL_LIMIT: z.coerce.number().int().min(1).max(20).default(5),
});

/**
 * Builds mysql2 PoolOptions/ConnectionOptions from process.env without
 * relying on Next.js-only `server-only` runtime conditions, so both
 * Next.js server code and standalone CLI scripts (e.g. `scripts/migrate.ts`)
 * can share the exact same TiDB TLS and pool configuration.
 */
export function buildPoolOptionsFromEnv(rawEnv: NodeJS.ProcessEnv = process.env): PoolOptions {
  const parsed = DbEnvSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid TiDB environment configuration: ${issues}`);
  }

  const env = parsed.data;
  const hasUri = Boolean(env.DATABASE_URL && /^mysql2?:\/\//i.test(env.DATABASE_URL));
  const hasDiscrete = Boolean(env.DB_HOST && env.DB_USER && env.DB_NAME);
  if (!hasUri && !hasDiscrete) {
    throw new Error(
      'TiDB is not configured. Provide a valid mysql:// DATABASE_URL or DB_HOST, DB_USER, and DB_NAME.',
    );
  }

  const baseOptions: PoolOptions = {
    waitForConnections: true,
    connectionLimit: env.DB_POOL_LIMIT,
    queueLimit: 25,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10_000,
    connectTimeout: 10_000,
    timezone: 'Z',
    supportBigNumbers: true,
    bigNumberStrings: false,
    ssl: {
      minVersion: 'TLSv1.2',
      rejectUnauthorized: env.DB_SSL_REJECT_UNAUTHORIZED,
    },
  };

  if (hasUri && env.DATABASE_URL) {
    return {
      ...baseOptions,
      uri: env.DATABASE_URL,
    };
  }

  return {
    ...baseOptions,
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD ?? '',
    database: env.DB_NAME,
  };
}
