import { randomUUID } from 'node:crypto';
import { runStrix, type RunOptions, type RunResult, type RunningHandle } from './strix-executor.ts';
import { type StrixCommandInput } from './strix-command-builder.ts';
import { inc } from '../observability/metrics.ts';
import { debug, info } from '../observability/logger.ts';

export type QueueJobStatus = 'queued' | 'running' | 'finished';

export type QueueCallbacks = {
  onStarted?: (job: QueueJob) => void;
  onFinished?: (job: QueueJob, result: RunResult) => void;
};

export type QueueJob = {
  id: string;
  status: QueueJobStatus;
  input: StrixCommandInput;
  options?: RunOptions;
  callbacks?: QueueCallbacks;
  handle?: RunningHandle;
  result?: RunResult;
};

const queue: QueueJob[] = [];
let activeJob: QueueJob | null = null;

async function processNext(): Promise<void> {
  if (activeJob) return;
  const next = queue.find((job) => job.status === 'queued');
  if (!next) return;

  next.status = 'running';
  activeJob = next;
  inc('queue_jobs_started_total');
  info('queue job started', { component: 'runner.queue', job_id: next.id });
  next.callbacks?.onStarted?.(next);

  next.handle = runStrix(next.input, next.options);
  const result = await next.handle.done;

  next.result = result;
  inc('queue_jobs_finished_total', { status: result.status });
  debug('queue job finished', { component: 'runner.queue', job_id: next.id, status: result.status });
  next.callbacks?.onFinished?.(next, result);
  next.status = 'finished';

  activeJob = null;
  await processNext();
}

export function enqueueRun(input: StrixCommandInput, options?: RunOptions, callbacks?: QueueCallbacks): QueueJob {
  const job: QueueJob = {
    id: `q_${randomUUID().replace(/-/g, '').slice(0, 10)}`,
    status: 'queued',
    input,
    options,
    callbacks,
  };

  queue.push(job);
  inc('queue_jobs_enqueued_total');
  void processNext();
  return job;
}

export function getQueueState(): { active_job_id: string | null; queued: number; running: number; finished: number } {
  const queued = queue.filter((j) => j.status === 'queued').length;
  const running = queue.filter((j) => j.status === 'running').length;
  const finished = queue.filter((j) => j.status === 'finished').length;
  return {
    active_job_id: activeJob?.id ?? null,
    queued,
    running,
    finished,
  };
}

export function getQueueJobs(): QueueJob[] {
  return [...queue];
}
