import type { ApiErrorCode, ApiProblem } from '@xglance/shared/api';
import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

const TITLES: Record<ApiErrorCode, string> = {
  'invalid-request': 'Invalid request',
  'pass-required': 'Valid pass required',
  'rate-limited': 'Too many requests',
  'upstream-unavailable': 'Data source unavailable',
  'upstream-busy': 'Data source busy',
  'not-found': 'Not found',
  'internal-error': 'Internal error',
};

/** An RFC 9457 problem response with a `code` clients switch on; `retryAfter` sets the Retry-After header in seconds. */
export function problem(c: Context, status: ContentfulStatusCode, code: ApiErrorCode, detail?: string, retryAfter?: number): Response {
  const body: ApiProblem = { type: 'about:blank', title: TITLES[code], status, code, instance: c.req.path, ...(detail ? { detail } : {}) };
  if (retryAfter) c.header('Retry-After', String(retryAfter));
  c.header('Cache-Control', 'no-store');
  return c.body(JSON.stringify(body), status, { 'Content-Type': 'application/problem+json' });
}
