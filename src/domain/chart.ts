import { formatClockMs, formatTemperature, type TimeOptions } from './format';
import { SAFE_BAND, type Reading } from './types';

export interface ChartPadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface ChartInput {
  readings: readonly Reading[];
  /** End of the time window, epoch ms. Normally the response's `to`. */
  windowEndMs: number;
  windowMinutes: number;
  width: number;
  height: number;
  padding: ChartPadding;
  band?: { minC: number; maxC: number };
  time?: TimeOptions;
  /**
   * Smallest distance between two time labels, in the same units as `width`. The chart shows as
   * many of 2 to 4 evenly spaced labels as fit. Omit it for the default of 4.
   */
  minLabelSpacing?: number;
}

export interface ChartPoint {
  x: number;
  y: number;
  at: string;
  temperatureC: number;
  /** Outside the safe band. */
  outside: boolean;
}

export interface ChartModel {
  plot: { left: number; top: number; right: number; bottom: number };
  /** SVG path for the temperature line, empty string when there are no readings. */
  linePath: string;
  points: ChartPoint[];
  band: { x: number; y: number; width: number; height: number };
  yTicks: { value: number; y: number }[];
  xTicks: { label: string; x: number }[];
  yDomain: { minC: number; maxC: number };
}

const MIN_X_TICKS = 2;
const MAX_X_TICKS = 4;

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * The visible temperature range: wide enough for the whole safe band and every reading,
 * with whole-degree edges and at least one degree of headroom.
 */
export function yDomainFor(
  readings: readonly Reading[],
  band: { minC: number; maxC: number } = SAFE_BAND,
): { minC: number; maxC: number } {
  let lo = band.minC;
  let hi = band.maxC;
  for (const r of readings) {
    lo = Math.min(lo, r.temperatureC);
    hi = Math.max(hi, r.temperatureC);
  }
  return { minC: Math.floor(lo - 1), maxC: Math.ceil(hi + 1) };
}

function tickStep(range: number): number {
  if (range <= 12) return 2;
  if (range <= 30) return 5;
  return 10;
}

export function buildChartModel(input: ChartInput): ChartModel {
  const { readings, windowEndMs, windowMinutes, width, height, padding } = input;
  const band = input.band ?? SAFE_BAND;
  const plot = {
    left: padding.left,
    top: padding.top,
    right: Math.max(padding.left + 1, width - padding.right),
    bottom: Math.max(padding.top + 1, height - padding.bottom),
  };
  const windowMs = windowMinutes * 60_000;
  const startMs = windowEndMs - windowMs;
  const yDomain = yDomainFor(readings, band);
  const span = yDomain.maxC - yDomain.minC;

  const xFor = (ms: number) =>
    round(plot.left + ((ms - startMs) / windowMs) * (plot.right - plot.left));
  const yFor = (c: number) =>
    round(plot.bottom - ((c - yDomain.minC) / span) * (plot.bottom - plot.top));

  const points: ChartPoint[] = readings
    .map((r) => ({ r, ms: Date.parse(r.at) }))
    .filter(({ ms }) => !Number.isNaN(ms))
    .sort((a, b) => a.ms - b.ms)
    .map(({ r, ms }) => ({
      x: Math.min(plot.right, Math.max(plot.left, xFor(ms))),
      y: yFor(r.temperatureC),
      at: r.at,
      temperatureC: r.temperatureC,
      outside: r.temperatureC < band.minC || r.temperatureC > band.maxC,
    }));

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' ');

  const step = tickStep(span);
  const yTicks: ChartModel['yTicks'] = [];
  for (let v = Math.ceil(yDomain.minC / step) * step; v <= yDomain.maxC; v += step) {
    yTicks.push({ value: v, y: yFor(v) });
  }

  const xTicks: ChartModel['xTicks'] = [];
  const fitting = input.minLabelSpacing
    ? Math.floor((plot.right - plot.left) / input.minLabelSpacing) + 1
    : MAX_X_TICKS;
  const tickCount = Math.min(MAX_X_TICKS, Math.max(MIN_X_TICKS, fitting));
  const tickMinutes = windowMinutes / (tickCount - 1);
  for (let i = 0; i < tickCount; i++) {
    const ms = startMs + i * tickMinutes * 60_000;
    xTicks.push({ label: formatClockMs(ms, input.time), x: xFor(ms) });
  }

  const bandTop = yFor(band.maxC);
  const bandBottom = yFor(band.minC);
  return {
    plot,
    linePath,
    points,
    band: {
      x: plot.left,
      y: bandTop,
      width: plot.right - plot.left,
      height: round(bandBottom - bandTop),
    },
    yTicks,
    xTicks,
    yDomain,
  };
}

/** Text alternative for the chart, read by screen readers instead of the drawing. */
export function describeSeries(
  readings: readonly Reading[],
  windowMinutes: number,
  band: { minC: number; maxC: number } = SAFE_BAND,
): string {
  if (readings.length === 0) {
    return `Temperature chart. No readings in the last ${windowMinutes} minutes.`;
  }
  const sorted = [...readings].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const temps = sorted.map((r) => r.temperatureC);
  const min = Math.min(...temps);
  const max = Math.max(...temps);
  const latest = temps[temps.length - 1] as number;
  const position =
    latest > band.maxC
      ? `above the safe range of ${band.minC} to ${band.maxC} degrees`
      : latest < band.minC
        ? `below the safe range of ${band.minC} to ${band.maxC} degrees`
        : `within the safe range of ${band.minC} to ${band.maxC} degrees`;
  return (
    `Temperature chart, last ${windowMinutes} minutes. ` +
    `Minimum ${formatTemperature(min)}, maximum ${formatTemperature(max)}, ` +
    `latest ${formatTemperature(latest)}, ${position}.`
  );
}
