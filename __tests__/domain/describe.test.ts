import { fixtures } from '@/data/fake-api';
import { describeDevice } from '@/domain/describe';

const now = Date.parse('2026-12-22T10:01:00Z');
const [cooler, fridge, dairy, dock] = fixtures.devices.items;

describe('describeDevice', () => {
  it('reads a whole row as one sentence group', () => {
    expect(describeDevice(fridge!, now)).toBe(
      'Vaccine Fridge, Clinic. Status warning. Temperature 8.9 degrees Celsius. ' +
        'Battery 74 percent. Signal good, -63 dBm. Updated 1 min ago.',
    );
  });

  it('calls out a low battery and an offline device', () => {
    expect(describeDevice(dairy!, now)).toContain('Battery 14 percent, low');
    expect(describeDevice(dock!, now)).toContain('Status offline');
    expect(describeDevice(cooler!, now)).toContain('Status OK');
  });

  it('handles a device that has never reported', () => {
    const silent = { ...cooler!, latest: null };
    const text = describeDevice(silent, now);
    expect(text).toContain('No reading yet');
    expect(text).toContain('Never reported');
  });
});
