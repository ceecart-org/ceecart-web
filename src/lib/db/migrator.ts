import { createHash, randomUUID } from 'crypto';
import fs from 'fs/promises';
import path from 'path';

export type MigrationSqlParam = string | number | boolean | null | Date;

export interface MigrationExecutor {
  query<T = unknown>(sql: string, params?: MigrationSqlParam[]): Promise<[T, unknown]>;
  execute<T = unknown>(sql: string, params?: MigrationSqlParam[]): Promise<[T, unknown]>;
}

export interface AppliedMigrationRow {
  filename: string;
  checksum_sha256: string;
}

export interface MigrationRunResult {
  applied: string[];
  skipped: string[];
}

export class MigrationChecksumError extends Error {
  constructor(filename: string, expected: string, actual: string) {
    super(
      `Migration checksum mismatch for "${filename}". Expected ${expected}, found ${actual}. Never modify an already-applied migration.`,
    );
    this.name = 'MigrationChecksumError';
  }
}

export class MigrationLockError extends Error {
  constructor(message = 'Could not acquire migration lock; another migration process may be running.') {
    super(message);
    this.name = 'MigrationLockError';
  }
}

const CREATE_MIGRATIONS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS schema_migrations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  filename VARCHAR(255) NOT NULL,
  checksum_sha256 CHAR(64) NOT NULL,
  applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_schema_migrations_filename (filename)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

const CREATE_LOCK_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS schema_migration_lock (
  id TINYINT UNSIGNED NOT NULL,
  is_locked TINYINT(1) NOT NULL DEFAULT 0,
  locked_by VARCHAR(64) NULL,
  locked_at DATETIME NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

/**
 * Computes a deterministic SHA-256 checksum over LF-normalized SQL content.
 */
export function computeMigrationChecksum(sqlContent: string): string {
  const normalized = sqlContent.replace(/\r\n/g, '\n').trim();
  return createHash('sha256').update(normalized, 'utf8').digest('hex');
}

/**
 * Splits a SQL migration file into individual executable statements while
 * stripping line comments (`-- ...`) and blank statements.
 */
export function splitSqlStatements(sqlContent: string): string[] {
  const withoutComments = sqlContent
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('--'))
    .join('\n');

  return withoutComments
    .split(';')
    .map((stmt) => stmt.trim())
    .filter((stmt) => stmt.length > 0);
}

/**
 * Acquires a TiDB-compatible table row lock to prevent concurrent migrations.
 */
async function acquireLock(executor: MigrationExecutor, ownerId: string): Promise<void> {
  await executor.query(CREATE_LOCK_TABLE_SQL);
  await executor.execute(
    'INSERT IGNORE INTO schema_migration_lock (id, is_locked, locked_by, locked_at) VALUES (1, 0, NULL, NULL)',
  );

  const [result] = await executor.execute<{ affectedRows: number }>(
    `UPDATE schema_migration_lock
     SET is_locked = 1, locked_by = ?, locked_at = UTC_TIMESTAMP()
     WHERE id = 1 AND (is_locked = 0 OR locked_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 15 MINUTE))`,
    [ownerId],
  );

  if (result.affectedRows !== 1) {
    throw new MigrationLockError();
  }
}

async function releaseLock(executor: MigrationExecutor, ownerId: string): Promise<void> {
  await executor.execute(
    'UPDATE schema_migration_lock SET is_locked = 0, locked_by = NULL, locked_at = NULL WHERE id = 1 AND locked_by = ?',
    [ownerId],
  );
}

/**
 * Runs all pending forward-only SQL migrations in lexical order.
 * Because TiDB DDL auto-commits implicitly, statements execute sequentially
 * and `schema_migrations` is only updated after every statement in a file succeeds.
 */
export async function runMigrations(
  executor: MigrationExecutor,
  migrationsDir: string,
): Promise<MigrationRunResult> {
  const ownerId = randomUUID();
  await acquireLock(executor, ownerId);

  const applied: string[] = [];
  const skipped: string[] = [];

  try {
    await executor.query(CREATE_MIGRATIONS_TABLE_SQL);

    const [existingRows] = await executor.query<AppliedMigrationRow[]>(
      'SELECT filename, checksum_sha256 FROM schema_migrations ORDER BY filename ASC',
    );
    const appliedMap = new Map<string, string>(
      existingRows.map((row) => [row.filename, row.checksum_sha256]),
    );

    const entries = await fs.readdir(migrationsDir);
    const sqlFiles = entries.filter((f) => f.endsWith('.sql')).sort();

    for (const filename of sqlFiles) {
      const fullPath = path.join(migrationsDir, filename);
      const content = await fs.readFile(fullPath, 'utf8');
      const checksum = computeMigrationChecksum(content);

      const recordedChecksum = appliedMap.get(filename);
      if (recordedChecksum !== undefined) {
        if (recordedChecksum !== checksum) {
          throw new MigrationChecksumError(filename, recordedChecksum, checksum);
        }
        skipped.push(filename);
        continue;
      }

      const statements = splitSqlStatements(content);
      for (let i = 0; i < statements.length; i += 1) {
        const stmt = statements[i];
        if (!stmt) continue;
        try {
          await executor.query(stmt);
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          throw new Error(
            `Migration "${filename}" failed at statement ${i + 1}/${statements.length}: ${msg}`,
          );
        }
      }

      await executor.execute(
        'INSERT INTO schema_migrations (filename, checksum_sha256) VALUES (?, ?)',
        [filename, checksum],
      );
      applied.push(filename);
    }

    return { applied, skipped };
  } finally {
    try {
      await releaseLock(executor, ownerId);
    } catch (releaseErr) {
      console.error('[CeeCart Migration Lock Release Error]', releaseErr);
    }
  }
}
