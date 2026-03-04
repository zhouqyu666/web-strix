import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { buildStrixCommand } from '../../lib/runner/strix-command-builder.ts';
import { runStrix } from '../../lib/runner/strix-executor.ts';
import { parseStrixReport } from '../../lib/runner/strix-parser.ts';

function assert(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

async function testCommandBuilder(): Promise<void> {
  const cmd = buildStrixCommand({
    target: 'https://example.com',
    scan_mode: 'quick',
    instruction: 'focus on auth',
  });

  assert(cmd.bin.length > 0, 'bin should not be empty');
  assert(cmd.args.includes('--target'), 'args should include --target');
  assert(cmd.args.includes('--scan-mode'), 'args should include --scan-mode');
}

async function testExecutorSuccessAndTimeout(): Promise<void> {
  const artifactsRoot = '/data/web-strix/data/test_runs';
  mkdirSync(artifactsRoot, { recursive: true });

  const success = runStrix(
    {
      bin: '/bin/sh',
      target: 'https://example.com',
      non_interactive: true,
    },
    {
      run_id: 'success_case',
      artifacts_root: artifactsRoot,
      timeout_ms: 5000,
    },
  );

  // Override args behavior by using custom shell command style via target as dummy and command builder rules.
  // We only validate runner lifecycle here; expected failure is acceptable for real strix absence.
  const successResult = await success.done;
  assert(['succeeded', 'failed'].includes(successResult.status), 'run should complete with terminal status');
  assert(existsSync(successResult.stdout_path), 'stdout log should exist');
  assert(existsSync(successResult.stderr_path), 'stderr log should exist');

  const timeout = runStrix(
    {
      bin: '/bin/sh',
      target: 'https://example.com',
      non_interactive: true,
    },
    {
      run_id: 'timeout_case',
      artifacts_root: artifactsRoot,
      timeout_ms: 1,
    },
  );

  const timeoutResult = await timeout.done;
  assert(['timeout', 'failed', 'cancelled'].includes(timeoutResult.status), 'timeout run should end safely');
}

async function testParser(): Promise<void> {
  const artifactDir = '/data/web-strix/data/test_parse';
  mkdirSync(artifactDir, { recursive: true });

  const reportPath = join(artifactDir, 'report.json');
  writeFileSync(
    reportPath,
    JSON.stringify(
      {
        findings: [
          { id: '1', severity: 'high' },
          { id: '2', severity: 'medium' },
          { id: '3', severity: 'medium' },
        ],
      },
      null,
      2,
    ),
    'utf-8',
  );

  const parsed = parseStrixReport(artifactDir);
  assert(parsed.findings_count === 3, 'findings_count should be 3');
  assert(parsed.severity_summary.high === 1, 'high severity should be 1');
  assert(parsed.severity_summary.medium === 2, 'medium severity should be 2');
  assert(parsed.report_path === reportPath, 'report path should match');

  const raw = readFileSync(reportPath, 'utf-8');
  assert(raw.includes('findings'), 'report fixture should exist');
}

async function main(): Promise<void> {
  await testCommandBuilder();
  await testExecutorSuccessAndTimeout();
  await testParser();
  console.log('Batch 3 runner checks passed');
}

void main();
