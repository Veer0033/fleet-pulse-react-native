import type { Problem } from '@/domain/types';

export type ApiErrorKind =
  /** The request never got a response: offline, refused, DNS failure. */
  | 'network'
  | 'timeout'
  /** The server answered with a non-2xx status. */
  | 'http'
  /** The server answered 2xx but the body did not match the contract. */
  | 'decode'
  /** The caller passed something that cannot be turned into a valid request. */
  | 'invalid-request';

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | undefined;
  readonly problem: Problem | undefined;

  constructor(
    kind: ApiErrorKind,
    message: string,
    extra: { status?: number; problem?: Problem; cause?: unknown } = {},
  ) {
    super(message, extra.cause === undefined ? undefined : { cause: extra.cause });
    this.name = 'ApiError';
    this.kind = kind;
    this.status = extra.status;
    this.problem = extra.problem;
  }
}

export interface ErrorPresentation {
  title: string;
  message: string;
}

/** Plain-language text for an error, shown in the error state next to the Retry button. */
export function describeError(error: unknown): ErrorPresentation {
  if (error instanceof ApiError) {
    switch (error.kind) {
      case 'network':
        return {
          title: 'Cannot reach the server',
          message: 'Check the connection and the server address in Settings, then try again.',
        };
      case 'timeout':
        return {
          title: 'The server took too long',
          message: 'The request timed out. Try again in a moment.',
        };
      case 'decode':
        return {
          title: 'Unexpected response',
          message: 'The server answered, but not in the format this app expects.',
        };
      case 'invalid-request':
        return { title: 'Invalid request', message: error.message };
      case 'http':
        return {
          title: error.problem?.title ?? `Server error (${error.status ?? 'unknown'})`,
          message: error.problem?.detail ?? 'The server could not complete the request.',
        };
    }
  }
  return { title: 'Something went wrong', message: 'An unexpected error occurred.' };
}

/**
 * Retry policy for queries: transient failures only, at most twice. A 4xx answer or a body that
 * does not match the contract will not change on retry, so those fail at once.
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= 2) return false;
  if (!(error instanceof ApiError)) return false;
  if (error.kind === 'network' || error.kind === 'timeout') return true;
  return error.kind === 'http' && (error.status ?? 0) >= 500;
}
