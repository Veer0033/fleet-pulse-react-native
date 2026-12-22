// Domain types for the Fleet Pulse contract (api/openapi.yaml, version 1.0.0).
// Timestamps stay ISO 8601 strings; they are parsed where they are used.

export type DeviceStatus = 'OK' | 'WARN' | 'OFFLINE';
export type InsightSource = 'claude' | 'rules';
export type Severity = 'info' | 'warning' | 'critical';
export type AnomalyKind =
  'temperature_excursion' | 'humidity' | 'low_battery' | 'weak_signal' | 'offline';

export interface Reading {
  at: string;
  temperatureC: number;
  humidityPct: number;
  batteryPct: number;
  rssiDbm: number;
}

export interface Device {
  id: string;
  name: string;
  location: string;
  status: DeviceStatus;
  batteryPct: number;
  rssiDbm: number;
  lastSeenAt: string;
  /** The newest reading, or null if the device has never reported. */
  latest: Reading | null;
}

export interface DeviceList {
  generatedAt: string;
  items: Device[];
}

export interface ReadingList {
  deviceId: string;
  from: string;
  to: string;
  /** Oldest first. */
  items: Reading[];
}

export interface Anomaly {
  kind: AnomalyKind;
  detail: string;
  /** When it started, if known. */
  at?: string | null;
}

export interface Insight {
  deviceId: string;
  generatedAt: string;
  source: InsightSource;
  /** Model id when source is `claude`, otherwise null. */
  model?: string | null;
  severity: Severity;
  summary: string;
  anomalies: Anomaly[];
  recommendedActions: string[];
}

/** RFC 9457 problem details, as returned for every error response. */
export interface Problem {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
}

export interface Health {
  status: 'UP';
  version?: string;
}

/** The safe temperature range for cold-chain storage, in degrees Celsius. */
export const SAFE_BAND = { minC: 2, maxC: 8 } as const;

/** Length of the chart window and of the readings request. */
export const CHART_WINDOW_MINUTES = 60;
