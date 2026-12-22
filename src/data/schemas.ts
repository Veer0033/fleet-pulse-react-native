import { z } from 'zod';

import type {
  Anomaly,
  Device,
  DeviceList,
  Health,
  Insight,
  Problem,
  Reading,
  ReadingList,
} from '@/domain/types';

// Runtime validation of every response, written against api/openapi.yaml (1.0.0).
// Each schema is checked against the hand-written domain type below with `satisfies`, so a
// drift between the two fails the type check. Unknown extra fields are stripped, not rejected,
// so a backward-compatible server change does not break the app.

const timestamp = z.iso.datetime({ offset: true });
const deviceId = z.string().regex(/^dev-[0-9]{3}$/);

export const readingSchema = z.object({
  at: timestamp,
  temperatureC: z.number().min(-40).max(85),
  humidityPct: z.number().min(0).max(100),
  batteryPct: z.number().int().min(0).max(100),
  rssiDbm: z.number().int().min(-120).max(0),
}) satisfies z.ZodType<Reading>;

export const deviceSchema = z.object({
  id: deviceId,
  name: z.string(),
  location: z.string(),
  status: z.enum(['OK', 'WARN', 'OFFLINE']),
  batteryPct: z.number().int().min(0).max(100),
  rssiDbm: z.number().int().min(-120).max(0),
  lastSeenAt: timestamp,
  latest: readingSchema.nullable(),
}) satisfies z.ZodType<Device>;

export const deviceListSchema = z.object({
  generatedAt: timestamp,
  items: z.array(deviceSchema),
}) satisfies z.ZodType<DeviceList>;

export const readingListSchema = z.object({
  deviceId: z.string(),
  from: timestamp,
  to: timestamp,
  items: z.array(readingSchema),
}) satisfies z.ZodType<ReadingList>;

export const anomalySchema = z.object({
  kind: z.enum(['temperature_excursion', 'humidity', 'low_battery', 'weak_signal', 'offline']),
  detail: z.string(),
  at: timestamp.nullable().optional(),
}) satisfies z.ZodType<Anomaly>;

export const insightSchema = z.object({
  deviceId: z.string(),
  generatedAt: timestamp,
  source: z.enum(['claude', 'rules']),
  model: z.string().nullable().optional(),
  severity: z.enum(['info', 'warning', 'critical']),
  summary: z.string().max(400),
  anomalies: z.array(anomalySchema),
  recommendedActions: z.array(z.string()).max(5),
}) satisfies z.ZodType<Insight>;

export const problemSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int(),
  detail: z.string().optional(),
  instance: z.string().optional(),
}) satisfies z.ZodType<Problem>;

export const healthSchema = z.object({
  status: z.literal('UP'),
  version: z.string().optional(),
}) satisfies z.ZodType<Health>;

/** The id format the contract allows. Checked before an id is placed in a URL path. */
export function isDeviceId(value: string): boolean {
  return deviceId.safeParse(value).success;
}
