import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import {
  computeMigrationChecksum,
  MigrationChecksumError,
  MigrationLockError,
  runMigrations,
  splitSqlStatements,
  type AppliedMigrationRow,
  type MigrationExecutor,
} from '@/lib/db/migrator';

class MockTiDbExecutor implements MigrationExecutor {
  public locked = false;
  public lockedBy: string | null = null;
  public applied = new Map<string, string>();
  public executedDdl: string[] = [];
  public failOnStatementSubstring: string | null = null;

  async query<T = unknown>(sql: string): Promise<[T, unknown]> {
    const trimmed = sql.trim();

    if (trimmed.startsWith('SELECT filename, checksum_sha256 FROM schema_migrations')) {
      const rows: AppliedMigrationRow[] = Array.from(this.applied.entries()).map(
        ([filename, checksum_sha256]) => ({ filename, checksum_sha256 }),
      );
      return [rows as unknown as T, []];
    }

    if (this.failOnStatementSubstring && trimmed.includes(this.failOnStatementSubstring)) {
      throw new Error(`Simulated DDL error on: ${this.failOnStatementSubstring}`);
    }

    if (
      !trimmed.startsWith('CREATE TABLE IF NOT EXISTS schema_migrations') &&
      !trimmed.startsWith('CREATE TABLE IF NOT EXISTS schema_migration_lock')
    ) {
      this.executedDdl.push(trimmed);
    }

    return [[] as unknown as T, []];
  }

  async execute<T = unknown>(sql: string, params: unknown[] = []): Promise<[T, unknown]> {
    const trimmed = sql.trim();

    if (trimmed.startsWith('INSERT IGNORE INTO schema_migration_lock')) {
      return [{ affectedRows: 1 } as unknown as T, []];
    }

    if (trimmed.startsWith('UPDATE schema_migration_lock') && trimmed.includes('SET is_locked = 1')) {
      if (this.locked) {
        return [{ affectedRows: 0 } as unknown as T, []];
      }
      this.locked = true;
      this.lockedBy = String(params[0] ?? '');
      return [{ affectedRows: 1 } as unknown as T, []];
    }

    if (trimmed.startsWith('UPDATE schema_migration_lock') && trimmed.includes('SET is_locked = 0')) {
      if (this.lockedBy === params[0]) {
        this.locked = false;
        this.lockedBy = null;
      }
      return [{ affectedRows: 1 } as unknown as T, []];
    }

    if (trimmed.startsWith('INSERT INTO schema_migrations')) {
      const filename = String(params[0]);
      const checksum = String(params[1]);
      this.applied.set(filename, checksum);
      return [{ affectedRows: 1 } as unknown as T, []];
    }

    return [{ affectedRows: 0 } as unknown as T, []];
  }
}

describe('Phase 2: TiDB Schema & Migration System', () => {
  const migrationsDir = path.resolve(process.cwd(), 'migrations');

  it('contains all migration files and all approved tables', async () => {
    const files = (await fs.readdir(migrationsDir)).filter((f) => f.endsWith('.sql')).sort();
    expect(files).toEqual([
      '0001_init_auth_and_rbac.sql',
      '0002_init_catalog.sql',
      '0003_init_cart_wishlist.sql',
      '0004_init_orders_payments.sql',
      '0005_init_cms_settings.sql',
      '0006_init_messaging_audit.sql',
      '0007_init_sessions_verification.sql',
      '0008_init_storefront_content.sql',
      '0009_offer_banner_image.sql',
      '0010_product_subcategory.sql',
    ]);

    const allSql = (
      await Promise.all(files.map((f) => fs.readFile(path.join(migrationsDir, f), 'utf8')))
    ).join('\n');

    const expectedTables = [
      'users',
      'roles',
      'admin_users',
      'password_resets',
      'addresses',
      'categories',
      'products',
      'product_variants',
      'product_images',
      'carts',
      'cart_items',
      'wishlists',
      'wishlist_items',
      'orders',
      'order_items',
      'inventory_reservations',
      'order_status_history',
      'payments',
      'payment_transactions',
      'refunds',
      'coupons',
      'coupon_usage',
      'banners',
      'shipping_settings',
      'cod_settings',
      'store_settings',
      'email_outbox',
      'email_logs',
      'audit_logs',
      'system_error_logs',
    ];

    for (const table of expectedTables) {
      expect(allSql).toContain(`CREATE TABLE IF NOT EXISTS ${table} (`);
    }

    // Verify critical constraints from Phase 2 rules
    expect(allSql).toContain('COALESCE(variant_id, 0)');
    expect(allSql).toContain('UNIQUE KEY uq_cart_items_unique_line (cart_id, product_id, variant_key)');
    expect(allSql).toContain('UNIQUE KEY uq_inv_res_order_item (order_id, product_id, variant_key)');
    expect(allSql).toContain('UNIQUE KEY uq_payments_txnid (txnid)');
    expect(allSql).toContain('UNIQUE KEY uq_payment_tx_idempotency (idempotency_key)');
    expect(allSql).toContain('UNIQUE KEY uq_refunds_token (refund_token)');
    expect(allSql).toContain('guest_tracking_token_hash CHAR(64) NULL');
  });

  it('computes identical checksums regardless of CRLF vs LF line endings', () => {
    const lf = 'CREATE TABLE a (id INT);\nCREATE TABLE b (id INT);\n';
    const crlf = lf.replace(/\n/g, '\r\n');
    expect(computeMigrationChecksum(lf)).toBe(computeMigrationChecksum(crlf));
  });

  it('splits SQL statements cleanly and strips comments', () => {
    const stmts = splitSqlStatements('-- header comment\nCREATE TABLE a (id INT);\n\n-- mid\nCREATE TABLE b (id INT);');
    expect(stmts).toHaveLength(2);
    expect(stmts[0]).toBe('CREATE TABLE a (id INT)');
    expect(stmts[1]).toBe('CREATE TABLE b (id INT)');
  });

  it('applies all migrations once and skips them on re-run (idempotency)', async () => {
    const executor = new MockTiDbExecutor();

    const first = await runMigrations(executor, migrationsDir);
    expect(first.applied).toHaveLength(10);
    expect(first.skipped).toHaveLength(0);
    expect(executor.applied.size).toBe(10);
    expect(executor.locked).toBe(false);

    const ddlCountAfterFirst = executor.executedDdl.length;
    expect(ddlCountAfterFirst).toBe(38);

    const second = await runMigrations(executor, migrationsDir);
    expect(second.applied).toHaveLength(0);
    expect(second.skipped).toHaveLength(10);
    expect(executor.executedDdl.length).toBe(ddlCountAfterFirst);
    expect(executor.locked).toBe(false);
  });

  it('detects modified checksums on already-applied migrations', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ceecart-mig-'));
    try {
      const migFile = path.join(tmpDir, '0001_test.sql');
      await fs.writeFile(migFile, 'CREATE TABLE t1 (id INT);', 'utf8');

      const executor = new MockTiDbExecutor();
      await runMigrations(executor, tmpDir);

      // Tamper with applied migration
      await fs.writeFile(migFile, 'CREATE TABLE t1 (id BIGINT);', 'utf8');

      await expect(runMigrations(executor, tmpDir)).rejects.toBeInstanceOf(MigrationChecksumError);
      expect(executor.locked).toBe(false);
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('prevents concurrent migration execution when lock is held', async () => {
    const executor = new MockTiDbExecutor();
    executor.locked = true;
    executor.lockedBy = 'other-runner';

    await expect(runMigrations(executor, migrationsDir)).rejects.toBeInstanceOf(MigrationLockError);
  });

  it('never marks a partially failed migration as applied and releases the lock', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ceecart-mig-fail-'));
    try {
      await fs.writeFile(
        path.join(tmpDir, '0001_partial.sql'),
        'CREATE TABLE ok_table (id INT);\nCREATE TABLE bad_table (id INT);',
        'utf8',
      );

      const executor = new MockTiDbExecutor();
      executor.failOnStatementSubstring = 'bad_table';

      await expect(runMigrations(executor, tmpDir)).rejects.toThrow(/statement 2\/2/);
      expect(executor.applied.size).toBe(0);
      expect(executor.locked).toBe(false);
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });
});
