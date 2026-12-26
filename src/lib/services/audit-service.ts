import 'server-only';
import { executeWrite } from '@/lib/db/query';

export interface AuditLogInput {
  actorType: 'admin' | 'system';
  actorId?: number | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}

/**
 * Writes an immutable security or administrative event to `audit_logs`.
 */
export async function recordAuditLog(input: AuditLogInput): Promise<void> {
  await executeWrite(
    `INSERT INTO audit_logs (actor_type, actor_id, action, entity_type, entity_id, metadata_json, ip_address)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      input.actorType,
      input.actorId ?? null,
      input.action,
      input.entityType,
      input.entityId,
      JSON.stringify(input.metadata ?? {}),
      input.ipAddress ?? null,
    ],
  );
}
