import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { processColor } from 'react-native';

import { fixtures } from '@/data/fake-api';
import { SAFE_BAND, type Insight } from '@/domain/types';
import { InsightCard } from '@/ui/insight-card';
import { StatusChip } from '@/ui/status-chip';
import { TemperatureChart } from '@/ui/temperature-chart';
import { darkPalette, lightPalette, ThemeProvider, type Scheme } from '@/ui/theme';

const renderThemed = (ui: ReactElement, scheme: Scheme = 'light') =>
  render(<ThemeProvider scheme={scheme}>{ui}</ThemeProvider>);

describe('StatusChip', () => {
  it.each([
    ['OK', 'Status OK'],
    ['WARN', 'Status warning'],
    ['OFFLINE', 'Status offline'],
  ] as const)('shows the %s text and speaks "%s"', async (status, spoken) => {
    await renderThemed(<StatusChip status={status} />);
    expect(screen.getByText(status)).toBeTruthy();
    expect(screen.getByLabelText(spoken)).toBeTruthy();
  });

  it('draws its icon larger when the system text size is larger', async () => {
    // jest-expo reports a font scale of 2; the chip icon is 14 points at scale 1.
    const iconWidth = (node: unknown): number | undefined => {
      if (Array.isArray(node)) return node.map(iconWidth).find((w) => w !== undefined);
      if (!node || typeof node !== 'object') return undefined;
      const { type, props, children } = node as {
        type?: string;
        props?: { width?: number };
        children?: unknown;
      };
      return type === 'RNSVGSvgView' ? props?.width : iconWidth(children);
    };
    await renderThemed(<StatusChip status="WARN" />);
    expect(iconWidth(screen.toJSON())).toBe(28);
  });
});

describe('InsightCard', () => {
  const rules = fixtures.insightDev002;
  const ai: Insight = {
    ...rules,
    source: 'claude',
    model: 'example-model-1',
    severity: 'critical',
  };

  it('shows the Rules badge for a rule-based insight, with the whole structured content', async () => {
    await renderThemed(<InsightCard insight={rules} />);
    expect(screen.getByTestId('insight-source-badge')).toHaveTextContent('Rules');
    expect(screen.getByLabelText(/not an AI model/)).toBeTruthy();
    expect(screen.getByText(/climbed from 5.1 to 8.9 C/)).toBeTruthy();
    expect(screen.getByText('Warning')).toBeTruthy();
    expect(screen.getByText(/Temperature excursion since/)).toBeTruthy();
    expect(screen.getByText(/Above 8.0 C since the last 10 minutes/)).toBeTruthy();
    expect(
      screen.getByText('Check that the door is closed and the compressor is running.'),
    ).toBeTruthy();
    expect(screen.getByText(/Move temperature-sensitive stock/)).toBeTruthy();
  });

  it('shows the AI badge, the model and the severity for a model-written insight', async () => {
    await renderThemed(<InsightCard insight={ai} />);
    expect(screen.getByTestId('insight-source-badge')).toHaveTextContent('AI');
    expect(screen.getByLabelText('Written by an AI model, example-model-1')).toBeTruthy();
    expect(screen.getByText('Critical')).toBeTruthy();
    expect(screen.getByText(/by example-model-1/)).toBeTruthy();
  });

  it('omits the anomaly and action sections when there are none', async () => {
    await renderThemed(
      <InsightCard
        insight={{ ...rules, severity: 'info', anomalies: [], recommendedActions: [] }}
      />,
    );
    expect(screen.queryByText('ANOMALIES')).toBeNull();
    expect(screen.queryByText('RECOMMENDED ACTIONS')).toBeNull();
    expect(screen.getByText('Info')).toBeTruthy();
  });
});

describe('TemperatureChart', () => {
  // The drawing is deliberately hidden from screen readers (the text summary replaces it).
  const HIDDEN = { includeHiddenElements: true };
  // react-native-svg hands the native view a processed color, not the CSS string.
  const svgColor = (css: string) => ({ type: 0, payload: processColor(css) });
  const readings = fixtures.readingsDev002.items;
  const props = {
    readings,
    windowEndMs: Date.parse(fixtures.readingsDev002.to),
    windowMinutes: 60,
  };
  const layout = (width: number) => ({
    nativeEvent: { layout: { x: 0, y: 0, width, height: 200 } },
  });

  it('describes the series for screen readers: minimum, maximum and latest', async () => {
    await renderThemed(<TemperatureChart {...props} />);
    const chart = screen.getByRole('image');
    expect(chart.props.accessibilityLabel).toBe(
      'Temperature chart, last 60 minutes. Minimum 5.0 °C, maximum 8.9 °C, ' +
        'latest 8.9 °C, above the safe range of 2 to 8 degrees.',
    );
  });

  it('draws the shaded 2 to 8 degree band and the line, sized to the measured width', async () => {
    await renderThemed(<TemperatureChart {...props} />);
    await fireEvent(screen.getByRole('image'), 'layout', layout(320));
    const band = screen.getByTestId('chart-band', HIDDEN);
    expect(band.props.fill).toEqual(svgColor(lightPalette.chart.band));
    expect(Number(band.props.height)).toBeGreaterThan(0);
    // The plot is the measured width minus the axis label column and the right padding.
    expect(Number(band.props.width)).toBeGreaterThan(250);
    expect(Number(band.props.width)).toBeLessThan(320);
    expect(String(screen.getByTestId('chart-line', HIDDEN).props.d)).toMatch(/^M[\d.]+ [\d.]+ L/);
  });

  it('is never blank while it waits for a layout event: it draws at a fallback width first', async () => {
    await renderThemed(<TemperatureChart {...props} />);
    // Host elements are live: read the number now, before the layout event changes it.
    const widthBefore = Number(screen.getByTestId('chart-band', HIDDEN).props.width);
    expect(widthBefore).toBeGreaterThan(0);

    await fireEvent(screen.getByRole('image'), 'layout', layout(200));
    const widthAfter = Number(screen.getByTestId('chart-band', HIDDEN).props.width);
    expect(widthAfter).toBeLessThan(widthBefore);
  });

  it('shows fewer time labels when the chart is narrow, so they never overlap', async () => {
    // SVG text is not a Text component: its string sits in the `content` prop of a TSpan host node.
    const timeLabels = () => {
      const found: string[] = [];
      const walk = (node: unknown): void => {
        if (Array.isArray(node)) return node.forEach(walk);
        if (!node || typeof node !== 'object') return;
        const { type, props, children } = node as {
          type?: string;
          props?: { content?: unknown };
          children?: unknown;
        };
        const content = props?.content;
        if (type === 'RNSVGTSpan' && typeof content === 'string') {
          if (/^\d{1,2}:\d{2}\s?[AP]M$/.test(content)) found.push(content);
        }
        walk(children);
      };
      walk(screen.toJSON());
      return found.length;
    };
    await renderThemed(<TemperatureChart {...props} />);
    await fireEvent(screen.getByRole('image'), 'layout', layout(360));
    expect(timeLabels()).toBe(4);

    await fireEvent(screen.getByRole('image'), 'layout', layout(200));
    expect(timeLabels()).toBeLessThan(4);
    expect(timeLabels()).toBeGreaterThanOrEqual(2);
  });

  it('uses the dark palette in dark mode', async () => {
    await renderThemed(<TemperatureChart {...props} />, 'dark');
    await fireEvent(screen.getByRole('image'), 'layout', layout(320));
    expect(screen.getByTestId('chart-band', HIDDEN).props.fill).toEqual(
      svgColor(darkPalette.chart.band),
    );
  });

  it('labels the band in text, not only by shading', async () => {
    await renderThemed(<TemperatureChart {...props} />);
    expect(screen.getByText(`Safe range ${SAFE_BAND.minC} to ${SAFE_BAND.maxC} °C`)).toBeTruthy();
    expect(screen.getByText('Outside range')).toBeTruthy();
  });
});
