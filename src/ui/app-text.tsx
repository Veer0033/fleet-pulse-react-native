import { Text, type TextProps, type TextStyle } from 'react-native';

import { useTheme } from './theme';

export type TextVariant = 'title' | 'headline' | 'body' | 'callout' | 'caption' | 'metric';

const VARIANTS: Record<TextVariant, TextStyle> = {
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 22 },
  callout: { fontSize: 15, lineHeight: 20 },
  caption: { fontSize: 13, lineHeight: 18 },
  metric: { fontSize: 28, lineHeight: 34, fontWeight: '700', fontVariant: ['tabular-nums'] },
};

// Text follows the system font scale. Most variants may grow to 2.2x; the large metric is
// capped lower so a single number cannot push the layout off screen.
const MAX_SCALE: Record<TextVariant, number> = {
  title: 2,
  headline: 2.2,
  body: 2.2,
  callout: 2.2,
  caption: 2.2,
  metric: 1.6,
};

interface AppTextProps extends TextProps {
  variant?: TextVariant;
  secondary?: boolean;
  color?: string;
}

export function AppText({
  variant = 'body',
  secondary = false,
  color,
  style,
  ...rest
}: AppTextProps) {
  const { colors } = useTheme();
  return (
    <Text
      maxFontSizeMultiplier={MAX_SCALE[variant]}
      {...rest}
      style={[
        VARIANTS[variant],
        { color: color ?? (secondary ? colors.textSecondary : colors.text) },
        style,
      ]}
    />
  );
}
