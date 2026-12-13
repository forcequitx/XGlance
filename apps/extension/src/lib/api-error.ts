import type { ApiProblem } from '@xglance/shared/api';

/** A non-2xx answer from the XGlance API, with its problem `code` and Retry-After seconds when it sent them. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiProblem['code'] | null,
    readonly retryAfter: number | null = null,
  ) {
    super(`XGlance API answered ${status}${code ? ` ${code}` : ''}`);
  }
}

/** Reads a failed answer's problem code and Retry-After; a body that is not JSON leaves the code null. */
export async function readApiError(res: Response): Promise<ApiError> {
  const problem = (await res.json().catch(() => null)) as ApiProblem | null;
  const retryAfter = Number(res.headers.get('Retry-After'));
  return new ApiError(res.status, problem?.code ?? null, retryAfter > 0 ? retryAfter : null);
}
