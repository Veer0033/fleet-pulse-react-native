import { Stack, useLocalSearchParams } from 'expo-router';
import { RefreshControl, ScrollView, View } from 'react-native';

import { useDeviceQuery, useInsightQuery, useReadingsQuery } from '@/data/queries';
import {
  formatClock,
  formatPercent,
  formatRelative,
  formatRssi,
  formatTemperature,
  signalLabel,
} from '@/domain/format';
import { CHART_WINDOW_MINUTES, type Device } from '@/domain/types';
import { usePullToRefresh } from '@/hooks/use-pull-to-refresh';
import { useNow } from '@/providers/clock';
import { AppText } from '@/ui/app-text';
import { Card } from '@/ui/card';
import { BatteryMetric, MetricTile, SignalMetric } from '@/ui/device-metrics';
import { InsightCard } from '@/ui/insight-card';
import { EmptyView, ErrorView, LoadingView, StateScreen } from '@/ui/state-views';
import { StatusChip } from '@/ui/status-chip';
import { TemperatureChart } from '@/ui/temperature-chart';
import { spacing, useTheme } from '@/ui/theme';

export function DeviceDetailScreen() {
  const params = useLocalSearchParams<{ id: string | string[] }>();
  const id = Array.isArray(params.id) ? (params.id[0] ?? '') : (params.id ?? '');

  const device = useDeviceQuery(id);
  const readings = useReadingsQuery(id);
  const insight = useInsightQuery(id);
  const { colors } = useTheme();

  const { refreshing, onRefresh } = usePullToRefresh(() =>
    Promise.all([device.refetch(), readings.refetch(), insight.refetch()]),
  );

  if (device.isPending) {
    return (
      <StateScreen>
        <LoadingView label="Loading device" />
      </StateScreen>
    );
  }
  if (!device.data) {
    return (
      <StateScreen>
        <ErrorView error={device.error} onRetry={() => void device.refetch()} />
      </StateScreen>
    );
  }

  return (
    <ScrollView
      testID="detail-scroll"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
      }
    >
      <Stack.Screen options={{ title: device.data.name }} />
      <CurrentValues device={device.data} />

      <Card>
        <AppText variant="headline">{`Temperature, last ${CHART_WINDOW_MINUTES} minutes`}</AppText>
        {readings.isPending ? (
          <LoadingView label="Loading readings" />
        ) : !readings.data ? (
          <ErrorView error={readings.error} onRetry={() => void readings.refetch()} />
        ) : readings.data.items.length === 0 ? (
          <EmptyView
            title="No readings"
            message={`This device reported nothing in the last ${CHART_WINDOW_MINUTES} minutes.`}
          />
        ) : (
          <TemperatureChart
            readings={readings.data.items}
            windowEndMs={Date.parse(readings.data.to)}
            windowMinutes={CHART_WINDOW_MINUTES}
          />
        )}
      </Card>

      {insight.isPending ? (
        <Card>
          <AppText variant="headline">Insight</AppText>
          <LoadingView label="Loading insight" />
        </Card>
      ) : !insight.data ? (
        <Card>
          <AppText variant="headline">Insight</AppText>
          <ErrorView error={insight.error} onRetry={() => void insight.refetch()} />
        </Card>
      ) : (
        <InsightCard insight={insight.data} />
      )}
    </ScrollView>
  );
}

function CurrentValues({ device }: { device: Device }) {
  const now = useNow();
  const { latest } = device;
  return (
    <Card>
      <View
        style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md }}
      >
        <StatusChip status={device.status} />
        <AppText variant="callout" secondary style={{ flexShrink: 1 }}>
          {device.location}
        </AppText>
      </View>
      {latest ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg }}>
            <MetricTile
              label="Temperature"
              accessibilityLabel={`Temperature ${latest.temperatureC.toFixed(1)} degrees Celsius`}
            >
              <AppText variant="metric">{formatTemperature(latest.temperatureC)}</AppText>
            </MetricTile>
            <MetricTile
              label="Humidity"
              accessibilityLabel={`Humidity ${Math.round(latest.humidityPct)} percent`}
            >
              <AppText variant="metric">{formatPercent(latest.humidityPct)}</AppText>
            </MetricTile>
            <MetricTile label="Battery" accessibilityLabel={`Battery ${device.batteryPct} percent`}>
              <BatteryMetric pct={device.batteryPct} />
            </MetricTile>
            <MetricTile
              label="Signal"
              accessibilityLabel={`Signal ${signalLabel(device.rssiDbm)}, ${formatRssi(device.rssiDbm)}`}
            >
              <SignalMetric rssiDbm={device.rssiDbm} />
            </MetricTile>
          </View>
          <AppText variant="caption" secondary>
            {`Last reading ${formatClock(latest.at)}, ${formatRelative(latest.at, now)}`}
          </AppText>
        </>
      ) : (
        <EmptyView title="No readings yet" message="This device has not reported anything." />
      )}
    </Card>
  );
}
