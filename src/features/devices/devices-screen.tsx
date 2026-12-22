import { useRouter } from 'expo-router';
import { FlatList, RefreshControl, View } from 'react-native';

import { useDevicesQuery } from '@/data/queries';
import { formatClock } from '@/domain/format';
import { usePullToRefresh } from '@/hooks/use-pull-to-refresh';
import { AppText } from '@/ui/app-text';
import { Button } from '@/ui/button';
import { EmptyView, ErrorView, LoadingView, StateScreen } from '@/ui/state-views';
import { spacing, useTheme } from '@/ui/theme';

import { DeviceRow } from './device-row';

export function DevicesScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const query = useDevicesQuery();
  const { refetch } = query;
  const { refreshing, onRefresh } = usePullToRefresh(refetch);

  if (query.isPending) {
    return (
      <StateScreen>
        <LoadingView label="Loading devices" />
      </StateScreen>
    );
  }
  if (!query.data) {
    return (
      <StateScreen>
        <ErrorView error={query.error} onRetry={() => void refetch()} />
      </StateScreen>
    );
  }

  const devices = query.data.items;
  const refreshControl = (
    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
  );

  return (
    <FlatList
      testID="devices-list"
      data={devices}
      keyExtractor={(device) => device.id}
      contentInsetAdjustmentBehavior="automatic"
      refreshControl={refreshControl}
      contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, flexGrow: 1 }}
      ListHeaderComponent={
        query.isError ? (
          <StaleBanner updatedAt={query.dataUpdatedAt} onRetry={() => void refetch()} />
        ) : undefined
      }
      ListEmptyComponent={
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <EmptyView
            title="No devices yet"
            message="The server has no devices to show. Pull down to refresh."
            actionLabel="Refresh"
            onAction={() => void refetch()}
          />
        </View>
      }
      renderItem={({ item }) => (
        <DeviceRow
          device={item}
          onPress={(id) => router.push({ pathname: '/device/[id]', params: { id } })}
        />
      )}
    />
  );
}

/** Shown above the list when a background refresh failed but older data is still on screen. */
function StaleBanner({ updatedAt, onRetry }: { updatedAt: number; onRetry: () => void }) {
  const { colors } = useTheme();
  const tone = colors.tones.warn;
  return (
    <View
      accessibilityRole="alert"
      style={{
        backgroundColor: tone.bg,
        borderRadius: 12,
        padding: spacing.md,
        gap: spacing.sm,
        marginBottom: spacing.sm,
      }}
    >
      <AppText variant="callout" color={tone.fg}>
        {`Could not refresh. Showing data from ${formatClock(new Date(updatedAt).toISOString())}.`}
      </AppText>
      <Button label="Retry" variant="secondary" onPress={onRetry} />
    </View>
  );
}
