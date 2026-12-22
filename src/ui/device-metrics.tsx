import { View } from 'react-native';

import { formatPercent, formatRssi, isBatteryLow, signalBars } from '@/domain/format';

import { AppText } from './app-text';
import { BatteryGlyph, SignalGlyph } from './icon';
import { spacing, useTheme } from './theme';

export function BatteryMetric({ pct }: { pct: number }) {
  const { colors } = useTheme();
  const low = isBatteryLow(pct);
  const color = low ? colors.tones.warn.fg : colors.textSecondary;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
      <BatteryGlyph pct={pct} color={color} />
      <AppText variant="callout" color={color} style={low ? { fontWeight: '700' } : undefined}>
        {formatPercent(pct)}
        {low ? ' low' : ''}
      </AppText>
    </View>
  );
}

export function SignalMetric({ rssiDbm }: { rssiDbm: number }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
      <SignalGlyph bars={signalBars(rssiDbm)} color={colors.textSecondary} />
      <AppText variant="callout" secondary>
        {formatRssi(rssiDbm)}
      </AppText>
    </View>
  );
}

/** Label above a value, used in the Detail screen's current-values grid. */
export function MetricTile({
  label,
  children,
  accessibilityLabel,
}: {
  label: string;
  children: React.ReactNode;
  accessibilityLabel: string;
}) {
  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel}
      style={{ flexBasis: '45%', flexGrow: 1, gap: spacing.xs }}
    >
      <AppText variant="caption" secondary>
        {label}
      </AppText>
      {children}
    </View>
  );
}
