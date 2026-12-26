import 'server-only';
import type { PoolConnection } from 'mysql2/promise';
import { getDbPool } from '@/lib/db/pool';

/**
 * Executes a callback inside an explicit TiDB transaction, automatically
 * committing on success or rolling back on any thrown error.
 */
export async function withTransaction<T>(
  fn: (connection: PoolConnection) => Promise<T>,
): Promise<T> {
  const pool = getDbPool();
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    const result = await fn(connection);
    await connection.commit();
    return result;
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error('[CeeCart DB Rollback Error]', rollbackError);
    }
    throw error;
  } finally {
    connection.release();
  }
}
