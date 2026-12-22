import { ActivityIndicator, ScrollView, View, type ScrollViewProps } from 'react-native';

import type { ReactNode } from 'react';

import { describeError } from '@/data/errors';

import { AppText } from './app-text';
import { Button } from './button';
import { spacing, useTheme } from './theme';

const centered = {
  alignItems: 'center',
  justifyContent: 'center',
  gap: spacing.md,
  padding: spacing.xl,
} as const;

/**
 * Full-screen host for a loading, error or empty state. It is a scroll view because a navigation
 * header (large title) pads and collapses through the scroll view's automatic content inset, and
 * a plain View would be drawn under the header. The state is centered in the space that is left.
 */
export function StateScreen({
  children,
  refreshControl,
}: {
  children: ReactNode;
  refreshControl?: ScrollViewProps['refreshControl'];
}) {
  return (
    <ScrollView
      testID="state-screen"
      contentInsetAdjustmentBehavior="automatic"
      refreshControl={refreshControl}
      contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
    >
      {children}
    </ScrollView>
  );
}

export function LoadingView({ label }: { label: string }) {
  const { colors } = useTheme();
  return (
    <View style={centered} accessible accessibilityRole="progressbar" accessibilityLabel={label}>
      <ActivityIndicator size="large" color={colors.primary} />
      <AppText secondary>{label}</AppText>
    </View>
  );
}

export function ErrorView({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { title, message } = describeError(error);
  return (
    <View style={centered}>
      <View accessible accessibilityRole="alert" style={{ gap: spacing.xs, alignItems: 'center' }}>
        <AppText variant="headline" style={{ textAlign: 'center' }}>
          {title}
        </AppText>
        <AppText secondary style={{ textAlign: 'center' }}>
          {message}
        </AppText>
      </View>
      <Button label="Retry" onPress={onRetry} />
    </View>
  );
}

export function EmptyView({
  title,
  message,
  actionLabel,
  onAction,
}: {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={centered}>
      <View accessible style={{ gap: spacing.xs, alignItems: 'center' }}>
        <AppText variant="headline" style={{ textAlign: 'center' }}>
          {title}
        </AppText>
        <AppText secondary style={{ textAlign: 'center' }}>
          {message}
        </AppText>
      </View>
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} variant="secondary" />
      ) : null}
    </View>
  );
}
