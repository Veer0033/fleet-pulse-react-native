import devices from '../../api/fixtures/devices.json';
import insight from '../../api/fixtures/insight-dev-002.json';
import problem from '../../api/fixtures/problem-404.json';
import readings from '../../api/fixtures/readings-dev-002.json';

import { ApiError } from '@/data/errors';
import { createHttpApi } from '@/data/http-api';

type FetchCall = { url: string; init: RequestInit | undefined };

function respond(status: number, body: unknown, contentType = 'application/json') {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => contentType },
    text: async () => text,
  } as unknown as Response;
}

function fakeFetch(handler: (url: string) => Response | Promise<Response>) {
  const calls: FetchCall[] = [];
  const impl = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init });
    return handler(String(input));
  }) as unknown as typeof fetch;
  return { impl, calls };
}

const BASE = 'http://localhost:8099';

async function failureOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('expected the call to fail');
}

describe('createHttpApi: requests', () => {
  it('requests /v1/devices as JSON and decodes the fixture', async () => {
    const { impl, calls } = fakeFetch(() => respond(200, devices));
    const list = await createHttpApi({ baseUrl: BASE, fetchImpl: impl }).listDevices();
    expect(calls[0]?.url).toBe('http://localhost:8099/v1/devices');
    expect(calls[0]?.init?.headers).toEqual({ Accept: 'application/json' });
    expect(list.items).toHaveLength(4);
  });

  it('tolerates a trailing slash and a path prefix in the base URL', async () => {
    const { impl, calls } = fakeFetch(() => respond(200, devices));
    await createHttpApi({ baseUrl: 'https://example.test/fleet/', fetchImpl: impl }).listDevices();
    expect(calls[0]?.url).toBe('https://example.test/fleet/v1/devices');
  });

  it('puts minutes and limit in the readings query string', async () => {
    const { impl, calls } = fakeFetch(() => respond(200, readings));
    await createHttpApi({ baseUrl: BASE, fetchImpl: impl }).listReadings('dev-002', {
      minutes: 60,
      limit: 60,
    });
    expect(calls[0]?.url).toBe(
      'http://localhost:8099/v1/devices/dev-002/readings?minutes=60&limit=60',
    );
  });

  it('requests the insight and the health endpoint', async () => {
    const { impl, calls } = fakeFetch((url) =>
      url.endsWith('/health')
        ? respond(200, { status: 'UP', version: 'mock' })
        : respond(200, insight),
    );
    const api = createHttpApi({ baseUrl: BASE, fetchImpl: impl });
    expect((await api.getInsight('dev-002')).source).toBe('rules');
    expect((await api.health()).version).toBe('mock');
    expect(calls.map((c) => c.url)).toEqual([
      'http://localhost:8099/v1/devices/dev-002/insight',
      'http://localhost:8099/health',
    ]);
  });

  it('refuses a device id that is not dev-NNN before any network call', async () => {
    const { impl } = fakeFetch(() => respond(200, {}));
    const api = createHttpApi({ baseUrl: BASE, fetchImpl: impl });
    for (const id of ['../admin', 'dev-1', 'dev-001/readings', '']) {
      const error = await failureOf(api.getDevice(id));
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).kind).toBe('invalid-request');
    }
    expect(impl).not.toHaveBeenCalled();
  });
});

describe('createHttpApi: failures', () => {
  it('turns a 404 problem+json into an http ApiError carrying the problem', async () => {
    const { impl } = fakeFetch(() => respond(404, problem, 'application/problem+json'));
    const error = (await failureOf(
      createHttpApi({ baseUrl: BASE, fetchImpl: impl }).getDevice('dev-999'),
    )) as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.kind).toBe('http');
    expect(error.status).toBe(404);
    expect(error.problem?.title).toBe('Device not found');
    expect(error.problem?.detail).toBe('No device with id dev-999.');
  });

  it('keeps the status when an error body is not problem JSON', async () => {
    const { impl } = fakeFetch(() => respond(502, '<html>Bad gateway</html>', 'text/html'));
    const error = (await failureOf(
      createHttpApi({ baseUrl: BASE, fetchImpl: impl }).listDevices(),
    )) as ApiError;
    expect(error.kind).toBe('http');
    expect(error.status).toBe(502);
    expect(error.problem).toBeUndefined();
  });

  it('reports a rejected fetch as a network error', async () => {
    const impl = jest.fn(async () => {
      throw new TypeError('Network request failed');
    }) as unknown as typeof fetch;
    const error = (await failureOf(
      createHttpApi({ baseUrl: BASE, fetchImpl: impl }).listDevices(),
    )) as ApiError;
    expect(error.kind).toBe('network');
  });

  it('reports a body that breaks the contract as a decode error naming the field', async () => {
    const broken = structuredClone(devices);
    (broken.items[1] as { status: string }).status = 'MELTING';
    const { impl } = fakeFetch(() => respond(200, broken));
    const error = (await failureOf(
      createHttpApi({ baseUrl: BASE, fetchImpl: impl }).listDevices(),
    )) as ApiError;
    expect(error.kind).toBe('decode');
    expect(error.message).toContain('items.1.status');
  });

  it('reports a 200 that is not JSON as a decode error', async () => {
    const { impl } = fakeFetch(() => respond(200, 'OK', 'text/plain'));
    const error = (await failureOf(
      createHttpApi({ baseUrl: BASE, fetchImpl: impl }).listDevices(),
    )) as ApiError;
    expect(error.kind).toBe('decode');
  });

  it('times out a request that never answers', async () => {
    const impl = jest.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const abort = new Error('Aborted');
            abort.name = 'AbortError';
            reject(abort);
          });
        }),
    ) as unknown as typeof fetch;
    const error = (await failureOf(
      createHttpApi({ baseUrl: BASE, fetchImpl: impl, timeoutMs: 20 }).listDevices(),
    )) as ApiError;
    expect(error.kind).toBe('timeout');
  });

  it('lets a caller abort pass through as an AbortError, not an ApiError', async () => {
    const impl = jest.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const abort = new Error('Aborted');
            abort.name = 'AbortError';
            reject(abort);
          });
        }),
    ) as unknown as typeof fetch;
    const controller = new AbortController();
    const pending = createHttpApi({ baseUrl: BASE, fetchImpl: impl }).listDevices(
      controller.signal,
    );
    controller.abort();
    const error = await failureOf(pending);
    expect(error).not.toBeInstanceOf(ApiError);
    expect((error as Error).name).toBe('AbortError');
  });
});
