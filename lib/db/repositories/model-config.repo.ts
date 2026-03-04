import { randomUUID } from 'node:crypto';
import { getDb } from '../client.ts';
import { maskSecret } from '../../security/redaction.ts';

export type ModelConfigRecord = {
  id: string;
  provider: string;
  model_name: string;
  auth_type: 'api_key' | 'router_key';
  secret_masked: string;
  is_active: boolean;
  created_at: string;
};

type ModelConfigRow = {
  id: string;
  provider: string;
  model_name: string;
  auth_type: 'api_key' | 'router_key';
  secret_ref: string;
  is_active: number;
  created_at: string;
};

export type CreateModelConfigParams = {
  id?: string;
  provider: string;
  model_name: string;
  auth_type: 'api_key' | 'router_key';
  secret_ref: string;
  secret_value_for_mask: string;
  is_active: boolean;
};

export function generateModelConfigId(): string {
  return `mcfg_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
}

function toRecord(row: ModelConfigRow, secretValueForMask?: string): ModelConfigRecord {
  return {
    id: row.id,
    provider: row.provider,
    model_name: row.model_name,
    auth_type: row.auth_type,
    secret_masked: secretValueForMask ? maskSecret(secretValueForMask) : '****',
    is_active: row.is_active === 1,
    created_at: row.created_at,
  };
}

export function createModelConfig(params: CreateModelConfigParams): ModelConfigRecord {
  const db = getDb();
  const id = params.id ?? generateModelConfigId();
  const createdAt = new Date().toISOString();

  db.exec('BEGIN TRANSACTION');
  try {
    if (params.is_active) {
      db.prepare('UPDATE model_configs SET is_active = 0 WHERE is_active = 1').run();
    }

    const insert = db.prepare(`
      INSERT INTO model_configs (id, provider, model_name, auth_type, secret_ref, is_active, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    insert.run(
      id,
      params.provider,
      params.model_name,
      params.auth_type,
      params.secret_ref,
      params.is_active ? 1 : 0,
      createdAt,
    );

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  return {
    id,
    provider: params.provider,
    model_name: params.model_name,
    auth_type: params.auth_type,
    secret_masked: maskSecret(params.secret_value_for_mask),
    is_active: params.is_active,
    created_at: createdAt,
  };
}

export function listModelConfigs(): ModelConfigRecord[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT id, provider, model_name, auth_type, secret_ref, is_active, created_at FROM model_configs ORDER BY created_at DESC')
    .all() as ModelConfigRow[];

  return rows.map((row) => toRecord(row));
}

export function activateModelConfig(configId: string): { activated_id: string; deactivated_ids: string[] } {
  const db = getDb();

  const existing = db
    .prepare('SELECT id FROM model_configs WHERE id = ? LIMIT 1')
    .get(configId) as { id: string } | undefined;

  if (!existing) {
    throw new Error('MODEL_CONFIG_NOT_FOUND');
  }

  const deactivatedRows = db
    .prepare('SELECT id FROM model_configs WHERE is_active = 1 AND id != ?')
    .all(configId) as { id: string }[];

  db.exec('BEGIN TRANSACTION');
  try {
    db.prepare('UPDATE model_configs SET is_active = 0 WHERE is_active = 1 AND id != ?').run(configId);
    db.prepare('UPDATE model_configs SET is_active = 1 WHERE id = ?').run(configId);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  return {
    activated_id: configId,
    deactivated_ids: deactivatedRows.map((r) => r.id),
  };
}
