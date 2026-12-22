import { act, fireEvent, screen, waitFor, within } from 'expo-router/testing-library';
import { RefreshControl } from 'react-native';

import { ApiError } from '@/data/errors';
import { createFakeApi, fixtures } from '@/data/fake-api';

import { renderApp } from '../support/harness';

/**
 * Found on a real device, not by the first tests: a loading or error state drawn in a plain View
 * sat under the large-title header. State screens must live in a scroll view with an automatic
 * content inset, which is what keeps content below the native header.
 */
function expectBelowHeader() {
  const host = screen.getByTestId('state-screen');
  expect(host.props.contentInsetAdjustmentBehavior).toBe('automatic');
}

describe('Devices screen', () => {
  it('shows a loading state until the list arrives', async () => {
    const api = createFakeApi();
    api.state.delayMs.devices = 500;
    await renderApp({ api });
    expect(screen.getByText('Loading devices')).toBeTruthy();
    expectBelowHeader();
    expect(screen.queryByText('Vaccine Fridge')).toBeNull();
    await act(async () => void (await jest.advanceTimersByTimeAsync(500)));
    await waitFor(() => expect(screen.getByText('Vaccine Fridge')).toBeTruthy());
    expect(screen.queryByText('Loading devices')).toBeNull();
  });

  it('lists every device with name, location, status chip, temperature, battery and signal', async () => {
    await renderApp();
    await waitFor(() => expect(screen.getByText('Walk-in Cooler A')).toBeTruthy());

    const rows = screen.getAllByRole('button', { name: /Status/ });
    expect(rows).toHaveLength(4);

    const fridge = within(screen.getByRole('button', { name: /Vaccine Fridge/ }));
    expect(fridge.getByText('Clinic')).toBeTruthy();
    expect(fridge.getByText('WARN')).toBeTruthy();
    expect(fridge.getByText('8.9 °C')).toBeTruthy();
    expect(fridge.getByText('74%')).toBeTruthy();
    expect(fridge.getByText('-63 dBm')).toBeTruthy();
    expect(fridge.getByText('Updated 1 min ago')).toBeTruthy();

    const dock = within(screen.getByRole('button', { name: /Loading Dock Sensor/ }));
    expect(dock.getByText('OFFLINE')).toBeTruthy();
    expect(dock.getByText('Warehouse')).toBeTruthy();
    expect(dock.getByText('Updated 39 min ago')).toBeTruthy();

    const dairy = within(screen.getByRole('button', { name: /Dairy Display/ }));
    expect(dairy.getByText('14% low')).toBeTruthy();

    expect(
      within(screen.getByRole('button', { name: /Walk-in Cooler A/ })).getByText('OK'),
    ).toBeTruthy();
  });

  it('gives each row one spoken description with status, temperature, battery and signal', async () => {
    await renderApp();
    await waitFor(() => expect(screen.getByText('Vaccine Fridge')).toBeTruthy());
    const row = screen.getByRole('button', { name: /Vaccine Fridge/ });
    expect(row.props.accessibilityLabel).toBe(
      'Vaccine Fridge, Clinic. Status warning. Temperature 8.9 degrees Celsius. ' +
        'Battery 74 percent. Signal good, -63 dBm. Updated 1 min ago.',
    );
    expect(row.props.accessibilityHint).toBe('Opens device details');
  });

  it('shows an error with Retry, and Retry loads the list', async () => {
    const api = createFakeApi({ devices: new ApiError('network', 'down') });
    await renderApp({ api });
    await waitFor(() => expect(screen.getByText('Cannot reach the server')).toBeTruthy());
    expect(screen.getByText(/server address in Settings/)).toBeTruthy();
    expectBelowHeader();

    api.state.devices = fixtures.devices;
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.getByText('Vaccine Fridge')).toBeTruthy());
    expect(api.callCount('listDevices')).toBe(2);
    expect(screen.queryByText('Cannot reach the server')).toBeNull();
  });

  it('shows an empty state when the server has no devices', async () => {
    const api = createFakeApi({
      devices: { generatedAt: fixtures.devices.generatedAt, items: [] },
    });
    await renderApp({ api });
    await waitFor(() => expect(screen.getByText('No devices yet')).toBeTruthy());
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeTruthy();
  });

  it('refreshes on pull to refresh', async () => {
    const api = createFakeApi();
    await renderApp({ api });
    await waitFor(() => expect(screen.getByText('Vaccine Fridge')).toBeTruthy());
    expect(api.callCount('listDevices')).toBe(1);

    const control = screen.getByTestId('devices-list').props.refreshControl;
    expect(control.type).toBe(RefreshControl);
    await act(async () => void (await control.props.onRefresh()));
    expect(api.callCount('listDevices')).toBe(2);
  });

  it('keeps the old list and says the refresh failed when a later refresh fails', async () => {
    const api = createFakeApi();
    await renderApp({ api });
    await waitFor(() => expect(screen.getByText('Vaccine Fridge')).toBeTruthy());

    api.state.devices = new ApiError('timeout', 'slow');
    const control = screen.getByTestId('devices-list').props.refreshControl;
    await act(async () => void (await control.props.onRefresh()));

    await waitFor(() =>
      expect(screen.getByText(/Could not refresh\. Showing data from/)).toBeTruthy(),
    );
    expect(screen.getByText('Vaccine Fridge')).toBeTruthy();

    api.state.devices = fixtures.devices;
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.queryByText(/Could not refresh/)).toBeNull());
  });

  it('refreshes by itself every 30 seconds while the screen is visible', async () => {
    const api = createFakeApi();
    await renderApp({ api });
    await waitFor(() => expect(screen.getByText('Vaccine Fridge')).toBeTruthy());
    await act(async () => void (await jest.advanceTimersByTimeAsync(30_000)));
    expect(api.callCount('listDevices')).toBe(2);
  });

  it('opens the device detail when a row is pressed', async () => {
    const api = createFakeApi();
    await renderApp({ api });
    await waitFor(() => expect(screen.getByText('Vaccine Fridge')).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', { name: /Vaccine Fridge/ }));
    await waitFor(() => expect(screen).toHavePathname('/device/dev-002'));
    await waitFor(() => expect(screen.getByText('Temperature, last 60 minutes')).toBeTruthy());
    expect(api.callCount('getDevice')).toBeGreaterThanOrEqual(1);
  });

  it('stops refreshing the list while a device detail is open on top of it', async () => {
    const api = createFakeApi();
    await renderApp({ api });
    await waitFor(() => expect(screen.getByText('Vaccine Fridge')).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', { name: /Vaccine Fridge/ }));
    await waitFor(() => expect(screen).toHavePathname('/device/dev-002'));
    const before = api.callCount('listDevices');
    await act(async () => void (await jest.advanceTimersByTimeAsync(90_000)));
    expect(api.callCount('listDevices')).toBe(before);
  });
});
