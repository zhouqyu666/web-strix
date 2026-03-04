import { createHmac, timingSafeEqual } from 'node:crypto';

const DEFAULT_TTL_SECONDS = 5 * 60;

type TokenPayload = {
  kind: 'report' | 'log';
  job_id: string;
  path: string;
  exp: number;
};

function getSigningKey(): string {
  return process.env.DOWNLOAD_TOKEN_SECRET ?? 'dev-insecure-token-secret-change-me';
}

function encode(payload: TokenPayload): string {
  return Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
}

function sign(encodedPayload: string): string {
  return createHmac('sha256', getSigningKey()).update(encodedPayload).digest('base64url');
}

export function issueDownloadToken(input: {
  kind: 'report' | 'log';
  job_id: string;
  path: string;
  ttl_seconds?: number;
}): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: TokenPayload = {
    kind: input.kind,
    job_id: input.job_id,
    path: input.path,
    exp: now + (input.ttl_seconds ?? DEFAULT_TTL_SECONDS),
  };

  const encoded = encode(payload);
  const signature = sign(encoded);
  return `${encoded}.${signature}`;
}

export function verifyDownloadToken(token: string): { ok: true; payload: TokenPayload } | { ok: false; reason: string } {
  const [encoded, signature] = token.split('.');
  if (!encoded || !signature) {
    return { ok: false, reason: 'malformed token' };
  }

  const expected = sign(encoded);
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return { ok: false, reason: 'invalid signature' };
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as TokenPayload;
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp <= now) {
      return { ok: false, reason: 'token expired' };
    }
    return { ok: true, payload };
  } catch {
    return { ok: false, reason: 'invalid payload' };
  }
}
