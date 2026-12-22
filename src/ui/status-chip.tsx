import { View } from 'react-native';

import { statusPresentation } from '@/domain/format';
import type { DeviceStatus } from '@/domain/types';

import { AppText } from './app-text';
import { Icon } from './icon';
import { radius, spacing, useTheme } from './theme';

/** Status as icon plus text plus color. Color alone is never the signal. */
export function StatusChip({ status }: { status: DeviceStatus }) {
  const { colors } = useTheme();
  const presentation = statusPresentation(status);
  const tone = colors.tones[presentation.tone];
  return (
    <View
      accessible
      accessibilityLabel={presentation.spoken}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        alignSelf: 'flex-start',
        backgroundColor: tone.bg,
        borderRadius: radius.pill,
        paddingVertical: spacing.xs,
        paddingHorizontal: spacing.sm + 2,
      }}
    >
      <Icon name={presentation.icon} size={14} color={tone.fg} />
      <AppText variant="caption" color={tone.fg} style={{ fontWeight: '700' }}>
        {presentation.label}
      </AppText>
    </View>
  );
}
