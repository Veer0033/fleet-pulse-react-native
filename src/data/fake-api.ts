import devicesFixture from '../../api/fixtures/devices.json';
import insightFixture from '../../api/fixtures/insight-dev-002.json';
import readingsFixture from '../../api/fixtures/readings-dev-002.json';

import type { Device, DeviceList, Health, Insight, ReadingList } from '@/domain/types';

import type { FleetApi, ReadingsQuery } from './api';
import { ApiError } from './errors';
import { deviceListSchema, insightSchema, readingListSchema } from './schemas';

/** The vendored contract fixtures, decoded through the same schemas the HTTP client uses. */
export const fixtures = {
  devices: deviceListSchema.parse(devicesFixture) as DeviceList,
  readingsDev002: readingListSchema.parse(readingsFixture) as ReadingList,
  insightDev002: insightSchema.parse(insightFixture) as Insight,
};

export type FakeBehavior<T> = T | Error | (() => T | Promise<T>);

export interface FakeApiState {
  devices: FakeBehavior<DeviceList>;
  readings: FakeBehavior<ReadingList>;
  insight: FakeBehavior<Insight>;
  health: FakeBehavior<Health>;
  /** Artificial latency per method, in ms. */
  delayMs: { devices: number; device: number; readings: number; insight: number };
}

export interface FakeApi extends FleetApi {
  /** Mutable: tests change behavior between calls. */
  state: FakeApiState;
  /** Every call made, in order, for assertions. */
  calls: { method: keyof FleetApi; args: unknown[] }[];
  callCount(method: keyof FleetApi): number;
}

async function resolve<T>(
  behavior: FakeBehavior<T>,
  delayMs: number,
  signal?: AbortSignal,
): Promise<T> {
  if (delayMs > 0) {
    await new Promise<void>((done, fail) => {
      const timer = setTimeout(done, delayMs);
      signal?.addEventListener('abort', () => {
        clearTimeout(timer);
        const abort = new Error('Aborted');
        abort.name = 'AbortError';
        fail(abort);
      });
    });
  }
  if (behavior instanceof Error) throw behavior;
  if (typeof behavior === 'function') return (behavior as () => T | Promise<T>)();
  return behavior;
}

/** An in-memory FleetApi serving the contract fixtures. Never touches the network. */
export function createFakeApi(overrides: Partial<FakeApiState> = {}): FakeApi {
  const state: FakeApiState = {
    devices: fixtures.devices,
    readings: fixtures.readingsDev002,
    insight: fixtures.insightDev002,
    health: { status: 'UP', version: 'fake' },
    delayMs: { devices: 0, device: 0, readings: 0, insight: 0 },
    ...overrides,
  };
  const calls: FakeApi['calls'] = [];
  const record = (method: keyof FleetApi, ...args: unknown[]) => calls.push({ method, args });

  const api: FakeApi = {
    state,
    calls,
    callCount: (method) => calls.filter((c) => c.method === method).length,
    async listDevices(signal) {
      record('listDevices');
      return resolve(state.devices, state.delayMs.devices, signal);
    },
    async getDevice(id, signal) {
      record('getDevice', id);
      const list = await resolve(state.devices, state.delayMs.device, signal);
      const found: Device | undefined = list.items.find((d) => d.id === id);
      if (!found) {
        throw new ApiError('http', 'HTTP 404', {
          status: 404,
          problem: {
            type: 'https://fleet-pulse.example/problems/device-not-found',
            title: 'Device not found',
            status: 404,
            detail: `No device with id ${id}.`,
            instance: `/v1/devices/${id}`,
          },
        });
      }
      return found;
    },
    async listReadings(id, query?: ReadingsQuery, signal?: AbortSignal) {
      record('listReadings', id, query);
      return resolve(state.readings, state.delayMs.readings, signal);
    },
    async getInsight(id, signal) {
      record('getInsight', id);
      return resolve(state.insight, state.delayMs.insight, signal);
    },
    async health(signal) {
      record('health');
      return resolve(state.health, 0, signal);
    },
  };
  return api;
}
