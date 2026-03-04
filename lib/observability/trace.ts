import { createTraceId } from './logger.ts';

export function getOrCreateTraceId(request: Request): string {
  return request.headers.get('x-trace-id') ?? createTraceId();
}

export function withTraceHeaders(init: ResponseInit | undefined, traceId: string): ResponseInit {
  const headers = new Headers(init?.headers ?? {});
  headers.set('x-trace-id', traceId);
  return {
    ...init,
    headers,
  };
}
