export type AuthType = 'api_key' | 'router_key';

export type CreateModelConfigInput = {
  provider: string;
  model_name: string;
  auth_type: AuthType;
  secret_value: string;
  is_active?: boolean;
};

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: 'INVALID_ARGUMENT'; message: string; field?: string };

const AUTH_TYPES = new Set<AuthType>(['api_key', 'router_key']);

export function validateCreateModelConfig(input: unknown): ValidationResult<CreateModelConfigInput> {
  if (!input || typeof input !== 'object') {
    return { ok: false, code: 'INVALID_ARGUMENT', message: 'request body must be an object' };
  }

  const body = input as Record<string, unknown>;
  const provider = String(body.provider ?? '').trim();
  const modelName = String(body.model_name ?? '').trim();
  const authType = String(body.auth_type ?? '').trim() as AuthType;
  const secretValue = String(body.secret_value ?? '').trim();
  const isActive = body.is_active === undefined ? false : Boolean(body.is_active);

  if (!provider) {
    return { ok: false, code: 'INVALID_ARGUMENT', message: 'provider is required', field: 'provider' };
  }
  if (!modelName) {
    return { ok: false, code: 'INVALID_ARGUMENT', message: 'model_name is required', field: 'model_name' };
  }
  if (!AUTH_TYPES.has(authType)) {
    return { ok: false, code: 'INVALID_ARGUMENT', message: 'auth_type must be api_key or router_key', field: 'auth_type' };
  }
  if (!secretValue) {
    return { ok: false, code: 'INVALID_ARGUMENT', message: 'secret_value is required', field: 'secret_value' };
  }

  return {
    ok: true,
    data: {
      provider,
      model_name: modelName,
      auth_type: authType,
      secret_value: secretValue,
      is_active: isActive,
    },
  };
}
