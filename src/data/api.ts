import type { Device, DeviceList, Health, Insight, ReadingList } from '@/domain/types';

export interface ReadingsQuery {
  /** Window length ending now. Contract range 1 to 1440, default 60. */
  minutes?: number;
  /** Maximum readings returned, newest kept. Contract range 1 to 1440, default 60. */
  limit?: number;
}

/** The read side of the Fleet Pulse API. Screens and hooks depend on this, never on `fetch`. */
export interface FleetApi {
  listDevices(signal?: AbortSignal): Promise<DeviceList>;
  getDevice(id: string, signal?: AbortSignal): Promise<Device>;
  listReadings(id: string, query?: ReadingsQuery, signal?: AbortSignal): Promise<ReadingList>;
  getInsight(id: string, signal?: AbortSignal): Promise<Insight>;
  health(signal?: AbortSignal): Promise<Health>;
}
