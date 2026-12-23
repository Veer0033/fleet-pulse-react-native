import { buildChartModel, describeSeries, yDomainFor } from '@/domain/chart';
import { fixtures } from '@/data/fake-api';
import type { Reading } from '@/domain/types';

const readings = fixtures.readingsDev002.items;
const windowEndMs = Date.parse(fixtures.readingsDev002.to);

const reading = (at: string, temperatureC: number): Reading => ({
  at,
  temperatureC,
  humidityPct: 50,
  batteryPct: 80,
  rssiDbm: -60,
});

const padding = { top: 10, right: 10, bottom: 20, left: 30 };
const base = { windowEndMs, windowMinutes: 60, width: 330, height: 220, padding };

describe('yDomainFor', () => {
  it('covers the safe band and the readings, with a degree of headroom', () => {
    // Fixture readings run 5.0 to 8.9; the band is 2 to 8.
    expect(yDomainFor(readings)).toEqual({ minC: 1, maxC: 10 });
  });

  it('still shows the whole band when readings sit in the middle of it', () => {
    expect(yDomainFor([reading('2026-12-22T10:00:00Z', 5)])).toEqual({ minC: 1, maxC: 9 });
  });

  it('extends below the band for a cold excursion', () => {
    expect(yDomainFor([reading('2026-12-22T10:00:00Z', -3.5)]).minC).toBe(-5);
  });
});

describe('buildChartModel', () => {
  const model = buildChartModel({ ...base, readings });

  it('puts the newest reading on the right edge and older ones to its left', () => {
    const xs = model.points.map((p) => p.x);
    expect(xs[xs.length - 1]).toBe(model.plot.right);
    expect([...xs].sort((a, b) => a - b)).toEqual(xs);
    // 09:05 is 5 minutes into a 60 minute window.
    const expectedFirst = model.plot.left + (5 / 60) * (model.plot.right - model.plot.left);
    expect(model.points[0]?.x).toBeCloseTo(expectedFirst, 1);
  });

  it('draws warmer readings higher (smaller y)', () => {
    const first = model.points[0];
    const last = model.points[model.points.length - 1];
    expect(first && last && last.y < first.y).toBe(true);
  });

  it('shades the 2 to 8 degree band at the right height', () => {
    const { minC, maxC } = model.yDomain;
    const plotHeight = model.plot.bottom - model.plot.top;
    expect(model.band.height).toBeCloseTo(((8 - 2) / (maxC - minC)) * plotHeight, 1);
    expect(model.band.y).toBeCloseTo(model.plot.top + ((maxC - 8) / (maxC - minC)) * plotHeight, 1);
    expect(model.band.width).toBe(model.plot.right - model.plot.left);
  });

  it('marks exactly the readings above 8 degrees as outside (8.0 itself is inside)', () => {
    const outside = model.points.filter((p) => p.outside).map((p) => p.temperatureC);
    expect(outside).toEqual([8.4, 8.7, 8.9]);
  });

  it('builds one path with a move and a line per reading', () => {
    expect(model.linePath.startsWith('M')).toBe(true);
    expect(model.linePath.match(/L/g)).toHaveLength(readings.length - 1);
  });

  it('labels four times on the x axis across the hour, ending at the window end', () => {
    expect(model.xTicks).toHaveLength(4);
    expect(model.xTicks[0]?.x).toBe(model.plot.left);
    expect(model.xTicks[3]?.x).toBe(model.plot.right);
  });

  it('drops time labels, keeping the first and last, when they would not fit', () => {
    // The plot is 330 - 30 - 10 = 290 wide: 100 apart fits 3 labels, 200 apart fits 2.
    const three = buildChartModel({ ...base, readings, minLabelSpacing: 100 });
    expect(three.xTicks).toHaveLength(3);
    expect(three.xTicks[0]?.x).toBe(three.plot.left);
    expect(three.xTicks[2]?.x).toBe(three.plot.right);

    const two = buildChartModel({ ...base, readings, minLabelSpacing: 200 });
    expect(two.xTicks).toHaveLength(2);
    expect(two.xTicks[0]?.x).toBe(two.plot.left);
    expect(two.xTicks[1]?.x).toBe(two.plot.right);

    // Even an absurd spacing keeps both ends of the window labelled.
    expect(buildChartModel({ ...base, readings, minLabelSpacing: 5000 }).xTicks).toHaveLength(2);
  });

  it('never puts two kept time labels closer than the requested spacing', () => {
    for (const spacing of [40, 60, 80, 100, 140, 200]) {
      const { xTicks } = buildChartModel({ ...base, readings, minLabelSpacing: spacing });
      const gaps = xTicks.slice(1).map((t, i) => t.x - (xTicks[i]?.x ?? 0));
      if (xTicks.length > 2) for (const gap of gaps) expect(gap).toBeGreaterThanOrEqual(spacing);
    }
  });

  it('places y ticks inside the plot, every 2 degrees for a small range', () => {
    const values = model.yTicks.map((t) => t.value);
    expect(values).toEqual([2, 4, 6, 8, 10]);
    for (const t of model.yTicks) {
      expect(t.y).toBeGreaterThanOrEqual(model.plot.top);
      expect(t.y).toBeLessThanOrEqual(model.plot.bottom);
    }
  });

  it('sorts readings that arrive out of order', () => {
    const shuffled = [...readings].reverse();
    expect(buildChartModel({ ...base, readings: shuffled }).linePath).toBe(model.linePath);
  });

  it('keeps readings older than the window on the left edge instead of drawing outside', () => {
    const old = buildChartModel({
      ...base,
      readings: [reading('2026-12-22T07:00:00Z', 5), ...readings],
    });
    expect(old.points[0]?.x).toBe(old.plot.left);
  });

  it('returns an empty line for no readings but still describes the band and axes', () => {
    const empty = buildChartModel({ ...base, readings: [] });
    expect(empty.linePath).toBe('');
    expect(empty.points).toEqual([]);
    expect(empty.band.height).toBeGreaterThan(0);
  });
});

describe('describeSeries (the text alternative for the chart)', () => {
  it('summarizes minimum, maximum and latest, and says the latest is above range', () => {
    expect(describeSeries(readings, 60)).toBe(
      'Temperature chart, last 60 minutes. Minimum 5.0 °C, maximum 8.9 °C, ' +
        'latest 8.9 °C, above the safe range of 2 to 8 degrees.',
    );
  });

  it('says within range or below range when that is the case', () => {
    expect(describeSeries([reading('2026-12-22T10:00:00Z', 5)], 60)).toContain(
      'within the safe range',
    );
    expect(describeSeries([reading('2026-12-22T10:00:00Z', 1.5)], 60)).toContain(
      'below the safe range',
    );
  });

  it('uses the newest reading as "latest" even if the input is unsorted', () => {
    const text = describeSeries([...readings].reverse(), 60);
    expect(text).toContain('latest 8.9');
  });

  it('says so when there are no readings', () => {
    expect(describeSeries([], 60)).toBe('Temperature chart. No readings in the last 60 minutes.');
  });
});
