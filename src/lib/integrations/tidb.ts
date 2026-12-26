import 'server-only';
import { getServerEnv, isDatabaseConfigured } from '@/config/env';

export interface TiDbConfigStatus {
  configured: boolean;
  poolLimit: number;
  sslVerify: boolean;
  port: number;
}

/**
 * Returns sanitized TiDB configuration status (no credentials).
 */
export function getTiDbConfigStatus(): TiDbConfigStatus {
  const env = getServerEnv();
  return {
    configured: isDatabaseConfigured(env),
    poolLimit: env.DB_POOL_LIMIT,
    sslVerify: env.DB_SSL_REJECT_UNAUTHORIZED,
    port: env.DB_PORT,
  };
}
