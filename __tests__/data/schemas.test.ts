import devices from '../../api/fixtures/devices.json';
import insight from '../../api/fixtures/insight-dev-002.json';
import problem from '../../api/fixtures/problem-404.json';
import readings from '../../api/fixtures/readings-dev-002.json';

import {
  deviceListSchema,
  deviceSchema,
  insightSchema,
  isDeviceId,
  problemSchema,
  readingListSchema,
} from '@/data/schemas';

describe('vendored contract fixtures decode', () => {
  it('decodes the device list: four devices, one of each status plus a second warning', () => {
    const list = deviceListSchema.parse(devices);
    expect(list.items.map((d) => d.id)).toEqual(['dev-001', 'dev-002', 'dev-003', 'dev-004']);
    expect(list.items.map((d) => d.status)).toEqual(['OK', 'WARN', 'WARN', 'OFFLINE']);
    expect(list.items[1]?.latest?.temperatureC).toBe(8.9);
  });

  it('decodes the readings for dev-002, oldest first', () => {
    const list = readingListSchema.parse(readings);
    expect(list.deviceId).toBe('dev-002');
    expect(list.items).toHaveLength(12);
    const times = list.items.map((r) => Date.parse(r.at));
    expect([...times].sort((a, b) => a - b)).toEqual(times);
  });

  it('decodes the insight, including a null model and an anomaly with a time', () => {
    const decoded = insightSchema.parse(insight);
    expect(decoded.source).toBe('rules');
    expect(decoded.model).toBeNull();
    expect(decoded.anomalies[0]?.kind).toBe('temperature_excursion');
    expect(decoded.recommendedActions).toHaveLength(2);
  });

  it('decodes the 404 problem', () => {
    expect(problemSchema.parse(problem)).toMatchObject({ status: 404, title: 'Device not found' });
  });
});

describe('the schemas reject what the contract forbids', () => {
  const device = devices.items[0];

  it('rejects an unknown status', () => {
    expect(deviceSchema.safeParse({ ...device, status: 'BROKEN' }).success).toBe(false);
  });

  it('rejects a malformed device id', () => {
    expect(deviceSchema.safeParse({ ...device, id: 'device-1' }).success).toBe(false);
    expect(isDeviceId('dev-001')).toBe(true);
    expect(isDeviceId('dev-1')).toBe(false);
    expect(isDeviceId('../etc/passwd')).toBe(false);
    expect(isDeviceId('dev-001/readings')).toBe(false);
  });

  it('rejects out-of-range readings', () => {
    const latest = { ...device?.latest };
    expect(
      deviceSchema.safeParse({ ...device, latest: { ...latest, temperatureC: 200 } }).success,
    ).toBe(false);
    expect(
      deviceSchema.safeParse({ ...device, latest: { ...latest, humidityPct: 101 } }).success,
    ).toBe(false);
    expect(deviceSchema.safeParse({ ...device, batteryPct: 12.5 }).success).toBe(false);
    expect(deviceSchema.safeParse({ ...device, rssiDbm: 5 }).success).toBe(false);
  });

  it('rejects a timestamp that is not ISO 8601 with a zone', () => {
    expect(deviceSchema.safeParse({ ...device, lastSeenAt: '2026-12-22 10:00:00' }).success).toBe(
      false,
    );
    expect(
      deviceSchema.safeParse({ ...device, lastSeenAt: '2026-12-22T10:00:00+05:30' }).success,
    ).toBe(true);
  });

  it('rejects an insight with an unknown source, a long summary or too many actions', () => {
    expect(insightSchema.safeParse({ ...insight, source: 'gpt' }).success).toBe(false);
    expect(insightSchema.safeParse({ ...insight, summary: 'x'.repeat(401) }).success).toBe(false);
    expect(
      insightSchema.safeParse({ ...insight, recommendedActions: ['1', '2', '3', '4', '5', '6'] })
        .success,
    ).toBe(false);
  });

  it('accepts a device that never reported (latest null)', () => {
    expect(deviceSchema.safeParse({ ...device, latest: null }).success).toBe(true);
  });

  it('strips unknown fields instead of failing, so additive server changes are safe', () => {
    const parsed = deviceSchema.parse({ ...device, firmware: '9.9' });
    expect('firmware' in parsed).toBe(false);
  });
});
