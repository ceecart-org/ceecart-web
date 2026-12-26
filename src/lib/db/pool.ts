import 'server-only';
import mysql, { type Pool, type PoolOptions } from 'mysql2/promise';
import { buildPoolOptionsFromEnv } from '@/lib/db/config';

declare global {
  var __ceecartDbPool: Pool | undefined;
}

/**
 * Builds mysql2 pool options for TiDB using TLS and conservative pooling limits.
 */
export function buildPoolOptions(): PoolOptions {
  return buildPoolOptionsFromEnv();
}

/**
 * Returns a singleton mysql2/promise connection pool for TiDB.
 */
export function getDbPool(): Pool {
  if (globalThis.__ceecartDbPool) {
    return globalThis.__ceecartDbPool;
  }

  const pool = mysql.createPool(buildPoolOptions());
  globalThis.__ceecartDbPool = pool;
  return pool;
}

/**
 * Verifies live TiDB connectivity with a lightweight SELECT 1 probe.
 */
export async function pingDatabase(): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
  const startedAt = Date.now();
  try {
    const pool = getDbPool();
    await pool.query('SELECT 1 AS ok');
    return { ok: true, latencyMs: Date.now() - startedAt };
  } catch (error) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      error: error instanceof Error ? error.message : 'Unknown database error',
    };
  }
}
