import { formatRelative, isBatteryLow, signalLabel, statusPresentation } from './format';
import type { Device } from './types';

/** One spoken sentence group for a device row, so VoiceOver reads it as a single item. */
export function describeDevice(device: Device, nowMs: number): string {
  const parts = [
    `${device.name}, ${device.location}`,
    statusPresentation(device.status).spoken,
    device.latest
      ? `Temperature ${device.latest.temperatureC.toFixed(1)} degrees Celsius`
      : 'No reading yet',
    `Battery ${device.batteryPct} percent${isBatteryLow(device.batteryPct) ? ', low' : ''}`,
    `Signal ${signalLabel(device.rssiDbm)}, ${device.rssiDbm} dBm`,
    device.latest ? `Updated ${formatRelative(device.lastSeenAt, nowMs)}` : 'Never reported',
  ];
  return `${parts.join('. ')}.`;
}
