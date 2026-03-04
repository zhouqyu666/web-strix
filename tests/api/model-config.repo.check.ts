import { getDb } from '../../lib/db/client.ts';
import { createModelConfig, listModelConfigs, activateModelConfig, generateModelConfigId } from '../../lib/db/repositories/model-config.repo.ts';
import { putModelConfigSecret } from '../../lib/security/secret-store.ts';

function assert(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

function resetTables(): void {
  const db = getDb();
  db.exec('DELETE FROM scan_reports;');
  db.exec('DELETE FROM scan_jobs;');
  db.exec('DELETE FROM model_configs;');
}

function testCreateAndList(): void {
  const configId = generateModelConfigId();
  const secretRef = putModelConfigSecret(configId, 'sk-test-abc123');

  const created = createModelConfig({
    id: configId,
    provider: 'anthropic',
    model_name: 'claude-sonnet-4-5',
    auth_type: 'api_key',
    secret_ref: secretRef,
    secret_value_for_mask: 'sk-test-abc123',
    is_active: true,
  });

  assert(created.id === configId, 'created id should match input id');
  assert(created.secret_masked.includes('****'), 'secret must be masked');

  const items = listModelConfigs();
  assert(items.length >= 1, 'list should include created record');
  assert(!Object.prototype.hasOwnProperty.call(items[0] as object, 'secret_value'), 'list must not include secret_value');
}

function testActivateFlow(): void {
  const id1 = generateModelConfigId();
  const id2 = generateModelConfigId();

  createModelConfig({
    id: id1,
    provider: 'anthropic',
    model_name: 'claude-sonnet-4-5',
    auth_type: 'api_key',
    secret_ref: putModelConfigSecret(id1, 'sk-aa11'),
    secret_value_for_mask: 'sk-aa11',
    is_active: true,
  });

  createModelConfig({
    id: id2,
    provider: 'openai',
    model_name: 'gpt-4.1',
    auth_type: 'api_key',
    secret_ref: putModelConfigSecret(id2, 'sk-bb22'),
    secret_value_for_mask: 'sk-bb22',
    is_active: false,
  });

  const activation = activateModelConfig(id2);
  assert(activation.activated_id === id2, 'activation id mismatch');
  assert(activation.deactivated_ids.includes(id1), 'previous active config should be deactivated');

  const items = listModelConfigs();
  const active = items.filter((x) => x.is_active);
  assert(active.length === 1, 'there must be exactly one active config');
  assert(active[0].id === id2, 'active config should be id2');
}

function main(): void {
  resetTables();
  testCreateAndList();
  resetTables();
  testActivateFlow();
  console.log('Batch 2 repository checks passed');
}

main();
