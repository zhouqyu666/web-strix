import { isAbsolute, normalize } from 'node:path';

export function assertSafePath(inputPath: string, fieldName: string): void {
  if (!inputPath || typeof inputPath !== 'string') {
    throw new Error(`${fieldName} is required`);
  }

  if (inputPath.includes('\0')) {
    throw new Error(`${fieldName} contains invalid null byte`);
  }

  const normalized = normalize(inputPath);
  if (normalized.includes('..')) {
    throw new Error(`${fieldName} must not contain parent traversal segments`);
  }
}

export function isLikelyUrl(target: string): boolean {
  return /^https?:\/\//i.test(target);
}

export function assertSafeTarget(target: string): void {
  if (!target || typeof target !== 'string') {
    throw new Error('target is required');
  }

  if (target.includes('\0')) {
    throw new Error('target contains invalid null byte');
  }

  if (isLikelyUrl(target)) {
    try {
      const url = new URL(target);
      if (!['http:', 'https:'].includes(url.protocol)) {
        throw new Error('target URL protocol must be http or https');
      }
      return;
    } catch {
      throw new Error('target must be a valid URL');
    }
  }

  const normalized = normalize(target);
  if (normalized.includes('..')) {
    throw new Error('target path must not contain parent traversal segments');
  }

  if (isAbsolute(target) || target.startsWith('./') || target.startsWith('/data/')) {
    return;
  }

  // Allow common local relative directory names.
  if (/^[a-zA-Z0-9._\/-]+$/.test(target)) {
    return;
  }

  throw new Error('target must be valid URL or safe local path');
}
