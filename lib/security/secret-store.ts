import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

const secretsRoot = process.env.SECRETS_DIR ?? '/data/web-strix/data/secrets';

function ensureSecretsDir(): void {
  if (!existsSync(secretsRoot)) {
    mkdirSync(secretsRoot, { recursive: true, mode: 0o700 });
  }
}

function filePathForConfigId(configId: string): string {
  return join(secretsRoot, `${configId}.secret`);
}

export function putModelConfigSecret(configId: string, secret: string): string {
  ensureSecretsDir();
  const filePath = filePathForConfigId(configId);
  const parent = dirname(filePath);
  if (!existsSync(parent)) {
    mkdirSync(parent, { recursive: true, mode: 0o700 });
  }

  writeFileSync(filePath, secret, { encoding: 'utf-8', mode: 0o600 });
  return `file-secret://model-config/${configId}`;
}

export function getModelConfigSecretByRef(secretRef: string): string | null {
  const prefix = 'file-secret://model-config/';
  if (!secretRef.startsWith(prefix)) {
    return null;
  }

  const configId = secretRef.slice(prefix.length);
  const filePath = filePathForConfigId(configId);
  if (!existsSync(filePath)) {
    return null;
  }

  return readFileSync(filePath, 'utf-8');
}
