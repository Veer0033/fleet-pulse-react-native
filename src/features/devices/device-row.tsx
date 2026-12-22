import { Pressable, View } from 'react-native';

import { describeDevice } from '@/domain/describe';
import { formatRelative, formatTemperature } from '@/domain/format';
import type { Device } from '@/domain/types';
import { useNow } from '@/providers/clock';
import { AppText } from '@/ui/app-text';
import { BatteryMetric, SignalMetric } from '@/ui/device-metrics';
import { Icon } from '@/ui/icon';
import { StatusChip } from '@/ui/status-chip';
import { radius, spacing, useTheme } from '@/ui/theme';

export function DeviceRow({ device, onPress }: { device: Device; onPress: (id: string) => void }) {
  const { colors } = useTheme();
  const now = useNow();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={describeDevice(device, now)}
      accessibilityHint="Opens device details"
      onPress={() => onPress(device.id)}
      style={({ pressed }) => ({
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.border,
        padding: spacing.lg,
        gap: spacing.md,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="headline">{device.name}</AppText>
          <AppText variant="callout" secondary>
            {device.location}
          </AppText>
        </View>
        <StatusChip status={device.status} />
        <View style={{ alignSelf: 'center' }}>
          <Icon name="chevron" size={14} color={colors.textSecondary} />
        </View>
      </View>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          columnGap: spacing.lg,
          rowGap: spacing.sm,
        }}
      >
        <AppText variant="metric" style={{ fontSize: 24, lineHeight: 30 }}>
          {formatTemperature(device.latest?.temperatureC)}
        </AppText>
        <BatteryMetric pct={device.batteryPct} />
        <SignalMetric rssiDbm={device.rssiDbm} />
      </View>
      <AppText variant="caption" secondary>
        {device.latest ? `Updated ${formatRelative(device.lastSeenAt, now)}` : 'Never reported'}
      </AppText>
    </Pressable>
  );
}
