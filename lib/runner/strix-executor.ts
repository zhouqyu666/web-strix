import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { buildStrixCommand, type StrixCommandInput } from './strix-command-builder.ts';
import { inc, observeMs } from '../observability/metrics.ts';
import { info, warn } from '../observability/logger.ts';

export type RunnerStatus = 'succeeded' | 'failed' | 'timeout' | 'cancelled';

export type RunOptions = {
  run_id?: string;
  artifacts_root?: string;
  timeout_ms?: number;
  trace_id?: string;
};

export type RunResult = {
  run_id: string;
  status: RunnerStatus;
  exit_code: number | null;
  started_at: string;
  ended_at: string;
  duration_ms: number;
  artifact_dir: string;
  stdout_path: string;
  stderr_path: string;
  command: string;
};

export type RunningHandle = {
  run_id: string;
  cancel: () => void;
  done: Promise<RunResult>;
};

const DEFAULT_TIMEOUT_MS = 10 * 60 * 1000;

function ensureDir(path: string): void {
  if (!existsSync(path)) {
    mkdirSync(path, { recursive: true, mode: 0o755 });
  }
}

function makeArtifactPaths(artifactsRoot: string, runId: string): {
  artifactDir: string;
  stdoutPath: string;
  stderrPath: string;
  metaPath: string;
} {
  const artifactDir = join(artifactsRoot, runId);
  ensureDir(artifactDir);
  return {
    artifactDir,
    stdoutPath: join(artifactDir, 'stdout.log'),
    stderrPath: join(artifactDir, 'stderr.log'),
    metaPath: join(artifactDir, 'meta.json'),
  };
}

function persistMeta(path: string, payload: Record<string, unknown>): void {
  writeFileSync(path, JSON.stringify(payload, null, 2), 'utf-8');
}

export function runStrix(input: StrixCommandInput, options: RunOptions = {}): RunningHandle {
  const runId = options.run_id ?? `run_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const artifactsRoot = options.artifacts_root ?? '/data/web-strix/data/strix_runs';
  const timeoutMs = options.timeout_ms ?? DEFAULT_TIMEOUT_MS;
  const traceId = options.trace_id;

  const built = buildStrixCommand(input);
  const { artifactDir, stdoutPath, stderrPath, metaPath } = makeArtifactPaths(artifactsRoot, runId);

  writeFileSync(stdoutPath, '', { flag: 'w' });
  writeFileSync(stderrPath, '', { flag: 'w' });

  const startedAt = new Date();
  let status: RunnerStatus = 'failed';
  let cancelled = false;
  let timedOut = false;
  let child: ChildProcessWithoutNullStreams | null = null;

  info('runner start', { component: 'runner.executor', trace_id: traceId, job_id: runId, command: built.redacted_command });
  inc('runner_runs_started_total');

  const done = new Promise<RunResult>((resolve) => {
    child = spawn(built.bin, built.args, {
      cwd: '/data',
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    child.stdout.on('data', (buf) => writeFileSync(stdoutPath, buf, { flag: 'a' }));
    child.stderr.on('data', (buf) => writeFileSync(stderrPath, buf, { flag: 'a' }));

    const timeout = setTimeout(() => {
      timedOut = true;
      warn('runner timeout reached', { component: 'runner.executor', trace_id: traceId, job_id: runId, timeout_ms: timeoutMs });
      if (child && !child.killed) {
        child.kill('SIGTERM');
      }
    }, timeoutMs);

    child.on('close', (code) => {
      clearTimeout(timeout);
      const endedAt = new Date();

      if (cancelled) {
        status = 'cancelled';
      } else if (timedOut) {
        status = 'timeout';
      } else if (code === 0) {
        status = 'succeeded';
      } else {
        status = 'failed';
      }

      const durationMs = endedAt.getTime() - startedAt.getTime();
      observeMs('runner_duration_ms', durationMs, { status });
      inc('runner_runs_finished_total', { status });

      const result: RunResult = {
        run_id: runId,
        status,
        exit_code: code,
        started_at: startedAt.toISOString(),
        ended_at: endedAt.toISOString(),
        duration_ms: durationMs,
        artifact_dir: artifactDir,
        stdout_path: stdoutPath,
        stderr_path: stderrPath,
        command: built.redacted_command,
      };

      info('runner finished', { component: 'runner.executor', trace_id: traceId, job_id: runId, status, exit_code: code, duration_ms: durationMs });
      persistMeta(metaPath, result as unknown as Record<string, unknown>);
      resolve(result);
    });

    child.on('error', (err) => {
      clearTimeout(timeout);
      writeFileSync(stderrPath, `spawn error: ${err.message}\n`, { flag: 'a' });
      const endedAt = new Date();
      const durationMs = endedAt.getTime() - startedAt.getTime();
      inc('runner_runs_finished_total', { status: 'failed' });
      observeMs('runner_duration_ms', durationMs, { status: 'failed' });

      warn('runner spawn error', { component: 'runner.executor', trace_id: traceId, job_id: runId, error: err.message });

      const result: RunResult = {
        run_id: runId,
        status: 'failed',
        exit_code: null,
        started_at: startedAt.toISOString(),
        ended_at: endedAt.toISOString(),
        duration_ms: durationMs,
        artifact_dir: artifactDir,
        stdout_path: stdoutPath,
        stderr_path: stderrPath,
        command: built.redacted_command,
      };
      persistMeta(metaPath, result as unknown as Record<string, unknown>);
      resolve(result);
    });
  });

  return {
    run_id: runId,
    cancel: () => {
      cancelled = true;
      if (child && !child.killed) {
        child.kill('SIGTERM');
      }
    },
    done,
  };
}
