import { createHash, randomUUID } from 'node:crypto';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export type LogContext = {
  trace_id?: string;
  job_id?: string;
  component?: string;
  [key: string]: unknown;
};

export function createTraceId(): string {
  return `trc_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

export function hashForAudit(value: string): string {
  return createHash('sha256').update(value).digest('hex').slice(0, 16);
}

function safeSerialize(data: unknown): unknown {
  if (!data || typeof data !== 'object') return data;

  const secretKeys = new Set(['secret', 'secret_value', 'api_key', 'token', 'authorization']);
  const input = data as Record<string, unknown>;
  const output: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(input)) {
    if (secretKeys.has(key.toLowerCase())) {
      output[key] = '[REDACTED]';
      continue;
    }

    if (typeof value === 'string' && value.length > 1000) {
      output[key] = `${value.slice(0, 1000)}...`;
      continue;
    }

    output[key] = value;
  }

  return output;
}

export function log(level: LogLevel, message: string, context?: LogContext): void {
  const contextData = safeSerialize(context ?? {});
  const safeContext =
    contextData && typeof contextData === 'object' && !Array.isArray(contextData)
      ? (contextData as Record<string, unknown>)
      : {};

  const payload = {
    ts: new Date().toISOString(),
    level,
    message,
    ...safeContext,
  };

  // stdout structured JSON log
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

export function info(message: string, context?: LogContext): void {
  log('info', message, context);
}

export function warn(message: string, context?: LogContext): void {
  log('warn', message, context);
}

export function error(message: string, context?: LogContext): void {
  log('error', message, context);
}

export function debug(message: string, context?: LogContext): void {
  if (process.env.LOG_LEVEL === 'debug') {
    log('debug', message, context);
  }
}
