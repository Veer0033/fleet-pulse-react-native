import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';

import { ApiError } from '@/data/errors';
import { createFakeApi, fixtures } from '@/data/fake-api';
import type { Insight } from '@/domain/types';
import { darkPalette } from '@/ui/theme';
import { processColor } from 'react-native';

import { renderApp } from '../support/harness';

const open = (options: Parameters<typeof renderApp>[0] = {}) =>
  renderApp({ initialUrl: '/device/dev-002', ...options });

const layoutChart = async () => {
  await fireEvent(screen.getByRole('image'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 200 } },
  });
};

describe('Device detail screen', () => {
  it('shows current values, the chart summary, and the insight with its Rules badge', async () => {
    await open();
    await waitFor(() => expect(screen.getByTestId('insight-card')).toBeTruthy());

    // Current values.
    expect(screen.getByText('WARN')).toBeTruthy();
    expect(screen.getByText('Clinic')).toBeTruthy();
    expect(screen.getByLabelText('Temperature 8.9 degrees Celsius')).toBeTruthy();
    expect(screen.getByLabelText('Humidity 48 percent')).toBeTruthy();
    expect(screen.getByLabelText('Battery 74 percent')).toBeTruthy();
    expect(screen.getByLabelText('Signal good, -63 dBm')).toBeTruthy();

    // Times are shown in the device time zone (pinned to UTC for the test run).
    expect(screen.getByText(/Last reading 10:00 AM, 1 min ago/)).toBeTruthy();

    // Chart with its text alternative.
    expect(screen.getByText('Temperature, last 60 minutes')).toBeTruthy();
    expect(screen.getByRole('image').props.accessibilityLabel).toContain(
      'Minimum 5.0 °C, maximum 8.9 °C, latest 8.9 °C, above the safe range of 2 to 8 degrees',
    );

    // Insight card and its source badge.
    expect(screen.getByTestId('insight-source-badge')).toHaveTextContent('Rules');
    expect(screen.getByText(/climbed from 5.1 to 8.9 C/)).toBeTruthy();
    expect(screen.getByText('Warning')).toBeTruthy();
    expect(screen.getByText(/Move temperature-sensitive stock/)).toBeTruthy();
  });

  it('shows the AI badge when the insight was written by the model', async () => {
    const insight: Insight = {
      ...fixtures.insightDev002,
      source: 'claude',
      model: 'example-model-1',
    };
    await open({ api: createFakeApi({ insight }) });
    await waitFor(() => expect(screen.getByTestId('insight-source-badge')).toHaveTextContent('AI'));
    expect(screen.getByLabelText('Written by an AI model, example-model-1')).toBeTruthy();
  });

  it('draws the chart with the safe band once laid out', async () => {
    await open();
    await waitFor(() => expect(screen.getByRole('image')).toBeTruthy());
    await layoutChart();
    expect(
      screen.getByTestId('chart-band', { includeHiddenElements: true }).props.height,
    ).toBeGreaterThan(0);
  });

  it('uses dark colors in dark mode', async () => {
    await open({ scheme: 'dark' });
    await waitFor(() => expect(screen.getByRole('image')).toBeTruthy());
    await layoutChart();
    expect(screen.getByTestId('chart-band', { includeHiddenElements: true }).props.fill).toEqual({
      type: 0,
      payload: processColor(darkPalette.chart.band),
    });
  });

  it('loads the insight independently: a slow insight does not hold up the chart', async () => {
    const api = createFakeApi();
    api.state.delayMs.insight = 5_000;
    await open({ api });

    await waitFor(() => expect(screen.getByRole('image')).toBeTruthy());
    expect(screen.getByText('Loading insight')).toBeTruthy();
    expect(screen.queryByTestId('insight-card')).toBeNull();

    await act(async () => void (await jest.advanceTimersByTimeAsync(5_000)));
    await waitFor(() => expect(screen.getByTestId('insight-card')).toBeTruthy());
    expect(screen.queryByText('Loading insight')).toBeNull();
  });

  it('shows an insight error with its own Retry while the chart stays on screen', async () => {
    const api = createFakeApi({ insight: new ApiError('timeout', 'slow') });
    await open({ api });
    await waitFor(() => expect(screen.getByText('The server took too long')).toBeTruthy());
    expect(screen.getByRole('image')).toBeTruthy();

    api.state.insight = fixtures.insightDev002;
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.getByTestId('insight-card')).toBeTruthy());
    expect(api.callCount('getInsight')).toBe(2);
  });

  it('shows a readings error with Retry while the insight still loads', async () => {
    const api = createFakeApi({ readings: new ApiError('network', 'down') });
    await open({ api });
    await waitFor(() => expect(screen.getByText('Cannot reach the server')).toBeTruthy());
    expect(screen.queryByRole('image')).toBeNull();
    expect(screen.getByTestId('insight-card')).toBeTruthy();

    api.state.readings = fixtures.readingsDev002;
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.getByRole('image')).toBeTruthy());
  });

  it('shows an empty chart state when there are no readings in the window', async () => {
    const api = createFakeApi({ readings: { ...fixtures.readingsDev002, items: [] } });
    await open({ api });
    await waitFor(() => expect(screen.getByText('No readings')).toBeTruthy());
    expect(screen.queryByRole('image')).toBeNull();
  });

  it('shows the not-found problem from the server for an unknown device, with Retry', async () => {
    const api = createFakeApi();
    await open({ api, initialUrl: '/device/dev-999' });
    await waitFor(() => expect(screen.getByText('Device not found')).toBeTruthy());
    expect(screen.getByText('No device with id dev-999.')).toBeTruthy();
    expect(screen.getByTestId('state-screen').props.contentInsetAdjustmentBehavior).toBe(
      'automatic',
    );
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
  });

  it('shows an empty state for a device that never reported', async () => {
    const [cooler, ...rest] = fixtures.devices.items;
    const silent = { ...cooler!, latest: null };
    const api = createFakeApi({ devices: { ...fixtures.devices, items: [silent, ...rest] } });
    await open({ api, initialUrl: '/device/dev-001' });
    await waitFor(() => expect(screen.getByText('No readings yet')).toBeTruthy());
  });

  it('refreshes the device, the readings and the insight on pull to refresh', async () => {
    const api = createFakeApi();
    await open({ api });
    await waitFor(() => expect(screen.getByTestId('insight-card')).toBeTruthy());
    const before = {
      device: api.callCount('getDevice'),
      readings: api.callCount('listReadings'),
      insight: api.callCount('getInsight'),
    };
    const scroll = screen.getByTestId('detail-scroll');
    await act(async () => void (await scroll.props.refreshControl.props.onRefresh()));
    expect(api.callCount('getDevice')).toBe(before.device + 1);
    expect(api.callCount('listReadings')).toBe(before.readings + 1);
    expect(api.callCount('getInsight')).toBe(before.insight + 1);
  });

  it('refreshes device and readings every 30 seconds, the insight every 2 minutes', async () => {
    const api = createFakeApi();
    await open({ api });
    await waitFor(() => expect(screen.getByTestId('insight-card')).toBeTruthy());
    const start = {
      readings: api.callCount('listReadings'),
      insight: api.callCount('getInsight'),
    };
    await act(async () => void (await jest.advanceTimersByTimeAsync(30_000)));
    expect(api.callCount('listReadings')).toBe(start.readings + 1);
    expect(api.callCount('getInsight')).toBe(start.insight);
    await act(async () => void (await jest.advanceTimersByTimeAsync(90_000)));
    expect(api.callCount('getInsight')).toBe(start.insight + 1);
  });
});
