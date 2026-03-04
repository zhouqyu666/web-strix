export type CreateScanJobInput = {
  target: string;
  scan_mode: 'quick' | 'full';
  instruction?: string;
  model_config_id?: string;
};

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: 'INVALID_ARGUMENT'; message: string; field?: string };

export function validateCreateScanJob(input: unknown): ValidationResult<CreateScanJobInput> {
  if (!input || typeof input !== 'object') {
    return { ok: false, code: 'INVALID_ARGUMENT', message: 'request body must be an object' };
  }

  const body = input as Record<string, unknown>;
  const target = String(body.target ?? '').trim();
  const scanMode = String(body.scan_mode ?? 'quick').trim() as 'quick' | 'full';
  const instructionRaw = body.instruction;
  const modelConfigRaw = body.model_config_id;

  if (!target) {
    return { ok: false, code: 'INVALID_ARGUMENT', message: 'target is required', field: 'target' };
  }

  if (!['quick', 'full'].includes(scanMode)) {
    return { ok: false, code: 'INVALID_ARGUMENT', message: 'scan_mode must be quick or full', field: 'scan_mode' };
  }

  if (instructionRaw !== undefined && typeof instructionRaw !== 'string') {
    return { ok: false, code: 'INVALID_ARGUMENT', message: 'instruction must be a string', field: 'instruction' };
  }

  const instruction = typeof instructionRaw === 'string' ? instructionRaw.trim() : undefined;
  if (instruction && instruction.length > 4000) {
    return { ok: false, code: 'INVALID_ARGUMENT', message: 'instruction is too long (max 4000 chars)', field: 'instruction' };
  }

  if (modelConfigRaw !== undefined && typeof modelConfigRaw !== 'string') {
    return { ok: false, code: 'INVALID_ARGUMENT', message: 'model_config_id must be a string', field: 'model_config_id' };
  }

  const modelConfigId = typeof modelConfigRaw === 'string' ? modelConfigRaw.trim() : undefined;

  return {
    ok: true,
    data: {
      target,
      scan_mode: scanMode,
      instruction,
      model_config_id: modelConfigId || undefined,
    },
  };
}
