import type { AnomalyKind, DeviceStatus, InsightSource, Severity } from './types';

const DASH = '—';

export interface TimeOptions {
  /** BCP 47 tag. Defaults to the device locale. */
  locale?: string;
  /** IANA zone. Defaults to the device time zone. */
  timeZone?: string;
}

export function formatTemperature(celsius: number | null | undefined): string {
  return celsius == null ? DASH : `${celsius.toFixed(1)} °C`;
}

export function formatPercent(value: number | null | undefined): string {
  return value == null ? DASH : `${Math.round(value)}%`;
}

export function formatRssi(dbm: number | null | undefined): string {
  return dbm == null ? DASH : `${Math.round(dbm)} dBm`;
}

/** Clock time in the device's own time zone, for example "09:55". */
export function formatClock(iso: string, options: TimeOptions = {}): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return DASH;
  return new Intl.DateTimeFormat(options.locale, {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: options.timeZone,
  }).format(new Date(ms));
}

/** Clock time for an epoch value, used by chart axis labels. */
export function formatClockMs(ms: number, options: TimeOptions = {}): string {
  return formatClock(new Date(ms).toISOString(), options);
}

/** Date and time in the device's own time zone, for example "22 Dec, 09:55". */
export function formatDateTime(iso: string, options: TimeOptions = {}): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return DASH;
  return new Intl.DateTimeFormat(options.locale, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: options.timeZone,
  }).format(new Date(ms));
}

/** English-only relative time. Future timestamps (clock skew) read as "just now". */
export function formatRelative(iso: string, nowMs: number): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return DASH;
  const seconds = Math.max(0, Math.round((nowMs - ms) / 1000));
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.round(hours / 24)} d ago`;
}

/** 0 to 4 bars from RSSI. The contract flags WARN below -85 dBm, which is 1 bar or less. */
export function signalBars(rssiDbm: number): 0 | 1 | 2 | 3 | 4 {
  if (rssiDbm >= -60) return 4;
  if (rssiDbm >= -70) return 3;
  if (rssiDbm >= -80) return 2;
  if (rssiDbm >= -90) return 1;
  return 0;
}

const SIGNAL_WORDS = ['very weak', 'weak', 'fair', 'good', 'excellent'] as const;

export function signalLabel(rssiDbm: number): string {
  return SIGNAL_WORDS[signalBars(rssiDbm)];
}

/** Matches the contract's WARN rule: battery below 20 percent. */
export function isBatteryLow(batteryPct: number): boolean {
  return batteryPct < 20;
}

export type Tone = 'ok' | 'warn' | 'offline' | 'info' | 'critical';
export type IconName = 'check' | 'alert' | 'offline' | 'info' | 'critical' | 'chevron';

export interface StatusPresentation {
  /** Visible chip text. Color is never the only signal: text and icon always ship with it. */
  label: string;
  tone: Tone;
  icon: IconName;
  /** Spoken label, longer than the chip text. */
  spoken: string;
}

const STATUS: Record<DeviceStatus, StatusPresentation> = {
  OK: { label: 'OK', tone: 'ok', icon: 'check', spoken: 'Status OK' },
  WARN: { label: 'WARN', tone: 'warn', icon: 'alert', spoken: 'Status warning' },
  OFFLINE: { label: 'OFFLINE', tone: 'offline', icon: 'offline', spoken: 'Status offline' },
};

export function statusPresentation(status: DeviceStatus): StatusPresentation {
  return STATUS[status];
}

export interface SeverityPresentation {
  label: string;
  tone: Tone;
  icon: IconName;
}

const SEVERITY: Record<Severity, SeverityPresentation> = {
  info: { label: 'Info', tone: 'info', icon: 'info' },
  warning: { label: 'Warning', tone: 'warn', icon: 'alert' },
  critical: { label: 'Critical', tone: 'critical', icon: 'critical' },
};

export function severityPresentation(severity: Severity): SeverityPresentation {
  return SEVERITY[severity];
}

export interface SourcePresentation {
  /** Badge text required by the product brief: "AI" for claude, "Rules" for rules. */
  label: string;
  spoken: string;
}

export function sourcePresentation(
  source: InsightSource,
  model?: string | null,
): SourcePresentation {
  if (source === 'claude') {
    return {
      label: 'AI',
      spoken: model ? `Written by an AI model, ${model}` : 'Written by an AI model',
    };
  }
  return { label: 'Rules', spoken: 'Written by deterministic rules, not an AI model' };
}

const ANOMALY_LABELS: Record<AnomalyKind, string> = {
  temperature_excursion: 'Temperature excursion',
  humidity: 'Humidity',
  low_battery: 'Low battery',
  weak_signal: 'Weak signal',
  offline: 'Offline',
};

export function anomalyLabel(kind: AnomalyKind): string {
  return ANOMALY_LABELS[kind];
}
