import { activateModelConfig } from '../../../../../lib/db/repositories/model-config.repo.ts';
import { getOrCreateTraceId, withTraceHeaders } from '../../../../../lib/observability/trace.ts';
import { info, warn } from '../../../../../lib/observability/logger.ts';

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

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const traceId = getOrCreateTraceId(request);
  const params = await context.params;
  const configId = params?.id;
  if (!configId) {
    return errorResponse('model config id is required', 'INVALID_ARGUMENT', 400, 'id', traceId);
  }

  try {
    const result = activateModelConfig(configId);
    info('model config activated', {
      trace_id: traceId,
      component: 'api.model-configs.activate',
      model_config_id: configId,
    });
    return Response.json(result, withTraceHeaders({ status: 200 }, traceId));
  } catch (error) {
    const message = error instanceof Error ? error.message : 'failed to activate model config';
    if (message === 'MODEL_CONFIG_NOT_FOUND') {
      return errorResponse('model config not found', 'NOT_FOUND', 404, 'id', traceId);
    }
    warn('failed to activate model config', {
      trace_id: traceId,
      component: 'api.model-configs.activate',
      message,
      model_config_id: configId,
    });
    return errorResponse(message, 'INTERNAL_ERROR', 500, undefined, traceId);
  }
}
