import type { z } from 'zod';

import type { FleetApi, ReadingsQuery } from './api';
import { ApiError } from './errors';
import {
  deviceListSchema,
  deviceSchema,
  healthSchema,
  insightSchema,
  isDeviceId,
  problemSchema,
  readingListSchema,
} from './schemas';

export interface HttpApiOptions {
  /** Already validated, see `parseBaseUrl`. A trailing slash is tolerated. */
  baseUrl: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 10_000;

function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

export function createHttpApi(options: HttpApiOptions): FleetApi {
  const base = options.baseUrl.replace(/\/+$/, '');
  const doFetch = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  async function get<S extends z.ZodType>(
    path: string,
    schema: S,
    callerSignal?: AbortSignal,
  ): Promise<z.output<S>> {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    const onCallerAbort = () => controller.abort();
    if (callerSignal?.aborted) controller.abort();
    callerSignal?.addEventListener('abort', onCallerAbort);

    try {
      let response: Response;
      try {
        response = await doFetch(`${base}${path}`, {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
      } catch (error) {
        if (timedOut)
          throw new ApiError('timeout', `Timed out after ${timeoutMs} ms`, { cause: error });
        // A caller abort (a query being cancelled) must stay an AbortError, not become a failure.
        if (isAbort(error)) throw error;
        throw new ApiError('network', 'Network request failed', { cause: error });
      }

      let text: string;
      try {
        text = await response.text();
      } catch (error) {
        if (timedOut)
          throw new ApiError('timeout', `Timed out after ${timeoutMs} ms`, { cause: error });
        if (isAbort(error)) throw error;
        throw new ApiError('network', 'The response body could not be read', { cause: error });
      }

      let body: unknown;
      try {
        body = text.length > 0 ? JSON.parse(text) : undefined;
      } catch {
        body = undefined;
      }

      if (!response.ok) {
        const problem = problemSchema.safeParse(body);
        throw new ApiError('http', `HTTP ${response.status}`, {
          status: response.status,
          problem: problem.success ? problem.data : undefined,
        });
      }

      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        const where = issue ? issue.path.join('.') || '(root)' : '(root)';
        throw new ApiError('decode', `Response does not match the contract at ${where}`, {
          cause: parsed.error,
        });
      }
      return parsed.data;
    } finally {
      clearTimeout(timer);
      callerSignal?.removeEventListener('abort', onCallerAbort);
    }
  }

  function devicePath(id: string): string {
    if (!isDeviceId(id)) {
      throw new ApiError('invalid-request', `"${id}" is not a device id (expected dev-NNN)`);
    }
    return `/v1/devices/${encodeURIComponent(id)}`;
  }

  return {
    listDevices: (signal) => get('/v1/devices', deviceListSchema, signal),
    getDevice: async (id, signal) => get(devicePath(id), deviceSchema, signal),
    listReadings: async (id, query: ReadingsQuery = {}, signal) => {
      // Built by hand: React Native's URLSearchParams has been incomplete in the past.
      const params: string[] = [];
      if (query.minutes !== undefined) params.push(`minutes=${encodeURIComponent(query.minutes)}`);
      if (query.limit !== undefined) params.push(`limit=${encodeURIComponent(query.limit)}`);
      const qs = params.join('&');
      return get(`${devicePath(id)}/readings${qs ? `?${qs}` : ''}`, readingListSchema, signal);
    },
    getInsight: async (id, signal) => get(`${devicePath(id)}/insight`, insightSchema, signal),
    health: (signal) => get('/health', healthSchema, signal),
  };
}
