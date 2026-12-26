import 'server-only';
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { PAGINATION } from '@/config/constants';
import { getDbPool } from '@/lib/db/pool';

export type SqlParam = string | number | boolean | null | Date;
export type DbExecutor = Pick<PoolConnection, 'execute'>;

/**
 * Executes a parameterized SELECT query and returns typed rows.
 */
export async function queryRows<T extends RowDataPacket>(
  sql: string,
  params: SqlParam[] = [],
  executor?: DbExecutor,
): Promise<T[]> {
  const target = executor ?? getDbPool();
  const [rows] = await target.execute<T[]>(sql, params);
  return rows;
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
