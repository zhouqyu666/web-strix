import { getJob, ensureMigrationsApplied } from '../../../../../lib/runner/job-service.ts';
import { issueDownloadToken } from '../../../../../lib/security/token-signer.ts';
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

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const traceId = getOrCreateTraceId(request);
  ensureMigrationsApplied();

  const params = await context.params;
  const jobId = params?.id;
  if (!jobId) {
    warn('missing job id for report endpoint', { trace_id: traceId, component: 'api.scan-jobs.report' });
    return errorResponse('job id is required', 'INVALID_ARGUMENT', 400, 'id', traceId);
  }

  const job = getJob(jobId);
  if (!job) {
    warn('scan job not found for report endpoint', {
      trace_id: traceId,
      component: 'api.scan-jobs.report',
      job_id: jobId,
    });
    return errorResponse('scan job not found', 'NOT_FOUND', 404, 'id', traceId);
  }

  if (!job.report) {
    info('report not available yet', {
      trace_id: traceId,
      component: 'api.scan-jobs.report',
      job_id: job.id,
      status: job.status,
    });

    return Response.json(
      {
        job_id: job.id,
        report_path: null,
        log_path: null,
        download_tokens: {
          report: null,
          log: null,
        },
      },
      withTraceHeaders({ status: 200 }, traceId),
    );
  }

  const reportPath = job.report.report_path?.trim();
  const logPath = job.report.log_path?.trim();

  if (!reportPath || !logPath) {
    warn('report artifacts missing paths', {
      trace_id: traceId,
      component: 'api.scan-jobs.report',
      job_id: job.id,
      status: job.status,
    });

    return Response.json(
      {
        job_id: job.id,
        report_path: null,
        log_path: null,
        download_tokens: {
          report: null,
          log: null,
        },
      },
      withTraceHeaders({ status: 200 }, traceId),
    );
  }

  const reportToken = issueDownloadToken({
    kind: 'report',
    job_id: job.id,
    path: reportPath,
  });
  const logToken = issueDownloadToken({
    kind: 'log',
    job_id: job.id,
    path: logPath,
  });

  info('issued report download tokens', {
    trace_id: traceId,
    component: 'api.scan-jobs.report',
    job_id: job.id,
  });

  return Response.json(
    {
      job_id: job.id,
      report_path: reportPath,
      log_path: logPath,
      download_tokens: {
        report: reportToken,
        log: logToken,
      },
    },
    withTraceHeaders({ status: 200 }, traceId),
  );
}
