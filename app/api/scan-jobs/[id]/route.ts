import { ensureMigrationsApplied, getJob } from '../../../../lib/runner/job-service.ts';
import { getOrCreateTraceId, withTraceHeaders } from '../../../../lib/observability/trace.ts';
import { warn } from '../../../../lib/observability/logger.ts';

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

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const traceId = getOrCreateTraceId(request);
  ensureMigrationsApplied();

  const params = await context.params;
  const jobId = params?.id;
  if (!jobId) {
    return errorResponse('job id is required', 'INVALID_ARGUMENT', 400, 'id', traceId);
  }

  try {
    const job = getJob(jobId);
    if (!job) {
      return errorResponse('scan job not found', 'NOT_FOUND', 404, 'id', traceId);
    }

    return Response.json(
      {
        job_id: job.id,
        target: job.target,
        scan_mode: job.scan_mode,
        instruction: job.instruction,
        status: job.status,
        timing: {
          created_at: job.created_at,
          started_at: job.started_at,
          ended_at: job.ended_at,
        },
        exit_code: job.exit_code,
        findings_count: job.report?.findings_count ?? 0,
        severity_summary: job.report?.severity_summary ?? {
          critical: 0,
          high: 0,
          medium: 0,
          low: 0,
        },
        report: job.report
          ? {
              report_path: job.report.report_path,
              log_path: job.report.log_path,
              created_at: job.report.created_at,
            }
          : null,
      },
      withTraceHeaders({ status: 200 }, traceId),
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'failed to get scan job';
    warn('failed to get scan job', { trace_id: traceId, component: 'api.scan-jobs.detail', message, job_id: jobId });
    return errorResponse(message, 'INTERNAL_ERROR', 500, undefined, traceId);
  }
}
