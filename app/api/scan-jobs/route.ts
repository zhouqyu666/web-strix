import { validateCreateScanJob } from '../../../lib/validation/scan-job.schema.ts';
import { createAndQueueScanJob, ensureMigrationsApplied, listJobs } from '../../../lib/runner/job-service.ts';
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

function parseListQuery(url: URL): {
  status?: string;
  target?: string;
  from?: string;
  to?: string;
  page: number;
  page_size: number;
} {
  const page = Math.max(1, Number(url.searchParams.get('page') ?? '1'));
  const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get('page_size') ?? '20')));

  return {
    status: url.searchParams.get('status') ?? undefined,
    target: url.searchParams.get('target') ?? undefined,
    from: url.searchParams.get('from') ?? undefined,
    to: url.searchParams.get('to') ?? undefined,
    page,
    page_size: pageSize,
  };
}

export async function POST(request: Request) {
  const traceId = getOrCreateTraceId(request);
  ensureMigrationsApplied();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    warn('invalid JSON in scan jobs POST', { trace_id: traceId, component: 'api.scan-jobs' });
    return errorResponse('request body must be valid JSON', 'INVALID_ARGUMENT', 400, undefined, traceId);
  }

  const validated = validateCreateScanJob(body);
  if (!validated.ok) {
    const field = 'field' in validated ? validated.field : undefined;
    const message = 'message' in validated ? validated.message : 'invalid request';
    const code = 'code' in validated ? validated.code : 'INVALID_ARGUMENT';

    warn('validation failed in scan jobs POST', {
      trace_id: traceId,
      component: 'api.scan-jobs',
      field,
      message,
    });
    return errorResponse(message, code, 400, field, traceId);
  }

  try {
    const created = createAndQueueScanJob({ ...validated.data, trace_id: traceId });
    info('scan job accepted', { trace_id: traceId, component: 'api.scan-jobs', job_id: created.id });

    return Response.json(
      {
        job_id: created.id,
        status: created.status,
        created_at: created.created_at,
      },
      withTraceHeaders({ status: 202 }, traceId),
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'failed to create scan job';
    warn('failed to create scan job', { trace_id: traceId, component: 'api.scan-jobs', message });
    return errorResponse(message, 'INTERNAL_ERROR', 500, undefined, traceId);
  }
}

export async function GET(request: Request) {
  const traceId = getOrCreateTraceId(request);
  ensureMigrationsApplied();

  try {
    const url = new URL(request.url);
    const query = parseListQuery(url);
    const result = listJobs(query);

    return Response.json(
      {
        items: result.items.map((x) => ({
          job_id: x.id,
          target: x.target,
          scan_mode: x.scan_mode,
          status: x.status,
          findings_count: x.findings_count,
          severity_summary: x.severity_summary,
          created_at: x.created_at,
        })),
        pagination: result.pagination,
      },
      withTraceHeaders({ status: 200 }, traceId),
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'failed to list scan jobs';
    warn('failed to list scan jobs', { trace_id: traceId, component: 'api.scan-jobs', message });
    return errorResponse(message, 'INTERNAL_ERROR', 500, undefined, traceId);
  }
}
