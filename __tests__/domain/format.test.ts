import {
  anomalyLabel,
  formatClock,
  formatDateTime,
  formatPercent,
  formatRelative,
  formatRssi,
  formatTemperature,
  isBatteryLow,
  severityPresentation,
  signalBars,
  signalLabel,
  sourcePresentation,
  statusPresentation,
} from '@/domain/format';
import type { DeviceStatus } from '@/domain/types';

describe('number formatting', () => {
  it('shows temperature with one decimal and the unit', () => {
    expect(formatTemperature(8.9)).toBe('8.9 °C');
    expect(formatTemperature(5)).toBe('5.0 °C');
    expect(formatTemperature(-1.25)).toBe('-1.3 °C');
  });

  it('shows a dash for a missing value instead of "null" or "NaN"', () => {
    expect(formatTemperature(null)).toBe('—');
    expect(formatTemperature(undefined)).toBe('—');
    expect(formatPercent(null)).toBe('—');
    expect(formatRssi(undefined)).toBe('—');
  });

  it('formats percent and RSSI', () => {
    expect(formatPercent(74)).toBe('74%');
    expect(formatPercent(46.9)).toBe('47%');
    expect(formatRssi(-63)).toBe('-63 dBm');
  });
});

describe('time formatting in the device time zone', () => {
  const iso = '2026-12-22T09:55:00Z';

  it('renders the same instant in different zones', () => {
    expect(formatClock(iso, { locale: 'en-GB', timeZone: 'UTC' })).toBe('09:55');
    expect(formatClock(iso, { locale: 'en-GB', timeZone: 'Asia/Kolkata' })).toBe('15:25');
    expect(formatClock(iso, { locale: 'en-GB', timeZone: 'America/New_York' })).toBe('04:55');
  });

  it('formats a date and time and survives a bad timestamp', () => {
    expect(formatDateTime(iso, { locale: 'en-GB', timeZone: 'UTC' })).toBe('22 Dec, 09:55');
    expect(formatClock('not a date')).toBe('—');
    expect(formatDateTime('')).toBe('—');
  });
});

describe('formatRelative', () => {
  const now = Date.parse('2026-12-22T10:00:00Z');
  const ago = (seconds: number) => new Date(now - seconds * 1000).toISOString();

  it.each([
    [0, 'just now'],
    [44, 'just now'],
    [45, '1 min ago'],
    [5 * 60, '5 min ago'],
    [59 * 60, '59 min ago'],
    [60 * 60, '1 h ago'],
    [23 * 3600, '23 h ago'],
    [24 * 3600, '1 d ago'],
    [3 * 86400, '3 d ago'],
  ])('%i seconds ago reads "%s"', (seconds, expected) => {
    expect(formatRelative(ago(seconds), now)).toBe(expected);
  });

  it('treats a timestamp from the future (clock skew) as "just now"', () => {
    expect(formatRelative(ago(-120), now)).toBe('just now');
  });
});

describe('signal and battery', () => {
  it.each([
    [-30, 4],
    [-60, 4],
    [-61, 3],
    [-70, 3],
    [-71, 2],
    [-80, 2],
    [-81, 1],
    [-90, 1],
    [-91, 0],
    [-120, 0],
  ])('%i dBm is %i bars', (rssi, bars) => {
    expect(signalBars(rssi)).toBe(bars);
  });

  it('names the signal quality and flags the contract WARN threshold as weak', () => {
    expect(signalLabel(-58)).toBe('excellent');
    expect(signalLabel(-63)).toBe('good');
    expect(signalLabel(-85)).toBe('weak');
    expect(signalLabel(-92)).toBe('very weak');
  });

  it('flags battery below 20 percent, as the contract does', () => {
    expect(isBatteryLow(19)).toBe(true);
    expect(isBatteryLow(20)).toBe(false);
    expect(isBatteryLow(14)).toBe(true);
  });
});

describe('status mapping', () => {
  const statuses: DeviceStatus[] = ['OK', 'WARN', 'OFFLINE'];

  it('maps each status to the chip text the brief names', () => {
    expect(statuses.map((s) => statusPresentation(s).label)).toEqual(['OK', 'WARN', 'OFFLINE']);
  });

  it('never relies on color alone: every status has its own text and its own icon', () => {
    const icons = statuses.map((s) => statusPresentation(s).icon);
    const labels = statuses.map((s) => statusPresentation(s).label);
    expect(new Set(icons).size).toBe(3);
    expect(new Set(labels).size).toBe(3);
    for (const s of statuses) expect(statusPresentation(s).spoken).toMatch(/^Status /);
  });

  it('maps the tones that drive color', () => {
    expect(statusPresentation('OK').tone).toBe('ok');
    expect(statusPresentation('WARN').tone).toBe('warn');
    expect(statusPresentation('OFFLINE').tone).toBe('offline');
  });
});

describe('insight presentation', () => {
  it('labels the source "AI" for claude and "Rules" for rules', () => {
    expect(sourcePresentation('claude', 'some-model').label).toBe('AI');
    expect(sourcePresentation('rules', null).label).toBe('Rules');
  });

  it('speaks the model when there is one, and says rules are not an AI model', () => {
    expect(sourcePresentation('claude', 'some-model').spoken).toContain('some-model');
    expect(sourcePresentation('claude').spoken).toBe('Written by an AI model');
    expect(sourcePresentation('rules').spoken).toContain('not an AI model');
  });

  it('gives each severity a distinct icon and label', () => {
    const all = (['info', 'warning', 'critical'] as const).map(severityPresentation);
    expect(all.map((s) => s.label)).toEqual(['Info', 'Warning', 'Critical']);
    expect(new Set(all.map((s) => s.icon)).size).toBe(3);
  });

  it('has a label for every anomaly kind', () => {
    expect(anomalyLabel('temperature_excursion')).toBe('Temperature excursion');
    expect(anomalyLabel('low_battery')).toBe('Low battery');
    expect(anomalyLabel('weak_signal')).toBe('Weak signal');
    expect(anomalyLabel('humidity')).toBe('Humidity');
    expect(anomalyLabel('offline')).toBe('Offline');
  });
});
