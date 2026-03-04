import { spawnSync } from 'node:child_process';

export function checkDockerAvailable(): { ok: boolean; detail: string } {
  const result = spawnSync('docker', ['info'], { stdio: 'pipe', timeout: 3000 });
  if (result.status === 0) {
    return { ok: true, detail: 'docker info succeeded' };
  }
  const stderr = result.stderr?.toString('utf-8')?.trim() ?? '';
  return { ok: false, detail: stderr || 'docker not available' };
}
