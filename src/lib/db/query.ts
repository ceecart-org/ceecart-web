import 'server-only';
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { PAGINATION } from '@/config/constants';
import { getDbPool } from '@/lib/db/pool';

export type SqlParam = string | number | boolean | null | Date;
export type DbExecutor = Pick<PoolConnection, 'execute'>;

const TRANSIENT_DB_CODES = new Set([
  'ENOTFOUND',
  'EAI_AGAIN',
  'ECONNRESET',
  'ECONNREFUSED',
  'ETIMEDOUT',
  'PROTOCOL_CONNECTION_LOST',
]);

function isTransientDbError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = (error as { code?: unknown }).code;
  return typeof code === 'string' && TRANSIENT_DB_CODES.has(code);
}

async function runWithTransientRetry<R>(
  fn: () => Promise<R>,
  allowRetry: boolean,
): Promise<R> {
  const maxAttempts = allowRetry ? 3 : 1;
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt >= maxAttempts || !isTransientDbError(error)) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, attempt * 250));
    }
  }
  throw lastError;
}

/**
 * Executes a parameterized SELECT query and returns typed rows.
 */
export async function queryRows<T extends RowDataPacket>(
  sql: string,
  params: SqlParam[] = [],
  executor?: DbExecutor,
): Promise<T[]> {
  const target = executor ?? getDbPool();
  return runWithTransientRetry(async () => {
    const [rows] = await target.execute<T[]>(sql, params);
    return rows;
  }, !executor);
}

/**
 * Executes a parameterized SELECT query and returns the first row or null.
 */
export async function queryOne<T extends RowDataPacket>(
  sql: string,
  params: SqlParam[] = [],
  executor?: DbExecutor,
): Promise<T | null> {
  const rows = await queryRows<T>(sql, params, executor);
  return rows[0] ?? null;
}

/**
 * Executes a parameterized INSERT/UPDATE/DELETE statement and returns ResultSetHeader.
 */
export async function executeWrite(
  sql: string,
  params: SqlParam[] = [],
  executor?: DbExecutor,
): Promise<ResultSetHeader> {
  const target = executor ?? getDbPool();
  const [result] = await target.execute<ResultSetHeader>(sql, params);
  return result;
}

/**
 * Normalizes page and limit into safe SQL LIMIT/OFFSET values.
 */
export function buildPagination(
  pageInput?: number,
  limitInput?: number,
): { page: number; limit: number; offset: number } {
  const page = Math.max(1, Math.floor(pageInput ?? PAGINATION.DEFAULT_PAGE));
  const limit = Math.min(
    PAGINATION.MAX_LIMIT,
    Math.max(1, Math.floor(limitInput ?? PAGINATION.DEFAULT_LIMIT)),
  );
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}
