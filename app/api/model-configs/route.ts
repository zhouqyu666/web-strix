import {
  createModelConfig,
  generateModelConfigId,
  listModelConfigs,
} from '../../../lib/db/repositories/model-config.repo.ts';
import { validateCreateModelConfig } from '../../../lib/validation/model-config.schema.ts';
import { putModelConfigSecret } from '../../../lib/security/secret-store.ts';
import { getOrCreateTraceId, withTraceHeaders } from '../../../lib/observability/trace.ts';
import { info, warn } from '../../../lib/observability/logger.ts';

function errorResponse(
  message: string,
  code = 'INVALID_ARGUMENT',
  status = 400,
  field?: string,
  traceId?: string,
) {
  return Response.json(
    {
      error: {
        code,
        message,
        details: field ? { field } : undefined,
      },
    },
    withTraceHeaders({ status }, traceId ?? 'unknown'),
  );
}

export async function GET(request: Request) {
  const traceId = getOrCreateTraceId(request);
  const items = listModelConfigs();
  return Response.json({ items }, withTraceHeaders({ status: 200 }, traceId));
}

export async function POST(request: Request) {
  const traceId = getOrCreateTraceId(request);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse('request body must be valid JSON', 'INVALID_ARGUMENT', 400, undefined, traceId);
  }

  const validated = validateCreateModelConfig(body);
  if (!validated.ok) {
    const field = 'field' in validated ? validated.field : undefined;
    const message = 'message' in validated ? validated.message : 'invalid request';
    const code = 'code' in validated ? validated.code : 'INVALID_ARGUMENT';

    warn('model config validation failed', {
      trace_id: traceId,
      component: 'api.model-configs',
      field,
      message,
    });
    return errorResponse(message, code, 400, field, traceId);
  }

  const input = validated.data;

  try {
    const configId = generateModelConfigId();
    const secretRef = putModelConfigSecret(configId, input.secret_value);

    const record = createModelConfig({
      id: configId,
      provider: input.provider,
      model_name: input.model_name,
      auth_type: input.auth_type,
      secret_ref: secretRef,
      secret_value_for_mask: input.secret_value,
      is_active: input.is_active ?? false,
    });

    info('model config created', { trace_id: traceId, component: 'api.model-configs', model_config_id: record.id });
    return Response.json(record, withTraceHeaders({ status: 201 }, traceId));
  } catch (error) {
    const message = error instanceof Error ? error.message : 'failed to create model config';
    return errorResponse(message, 'INTERNAL_ERROR', 500, undefined, traceId);
  }
}
