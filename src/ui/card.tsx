import { View, type ViewProps } from 'react-native';

import { radius, spacing, useTheme } from './theme';

export function Card({ style, ...rest }: ViewProps) {
  const { colors } = useTheme();
  return (
    <View
      {...rest}
      style={[
        {
          backgroundColor: colors.surface,
          borderRadius: radius.lg,
          padding: spacing.lg,
          borderWidth: 1,
          borderColor: colors.border,
          gap: spacing.md,
        },
        style,
      ]}
    />
  );
}
