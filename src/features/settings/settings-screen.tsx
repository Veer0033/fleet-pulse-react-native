import { useState } from 'react';
import { ActivityIndicator, ScrollView, TextInput, View } from 'react-native';

import { parseBaseUrl } from '@/data/base-url';
import { describeError } from '@/data/errors';
import { useHealthQuery } from '@/data/queries';
import { useSettings } from '@/providers/settings-provider';
import { AppText } from '@/ui/app-text';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { Icon } from '@/ui/icon';
import { LoadingView, StateScreen } from '@/ui/state-views';
import { radius, spacing, useTheme } from '@/ui/theme';

export function SettingsScreen() {
  const { colors } = useTheme();
  const settings = useSettings();
  const health = useHealthQuery();
  // null means "untouched": the field shows the saved address.
  const [draft, setDraft] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  if (settings.baseUrl === null) {
    return (
      <StateScreen>
        <LoadingView label="Loading settings" />
      </StateScreen>
    );
  }

  const text = draft ?? settings.baseUrl;
  const parsed = parseBaseUrl(text);
  const touched = draft !== null;
  const unchanged = parsed.ok && parsed.url === settings.baseUrl;
  const error = touched && !parsed.ok ? parsed.reason : null;
  const isDefault = settings.baseUrl === settings.defaultBaseUrl;

  const save = async () => {
    if (!parsed.ok) return;
    const result = await settings.save(text);
    if (result.ok) {
      setDraft(null);
      setSaved(true);
    }
  };
  const reset = async () => {
    await settings.reset();
    setDraft(null);
    setSaved(false);
  };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
    >
      <Card>
        <AppText variant="headline">Server address</AppText>
        <TextInput
          accessibilityLabel="Server address"
          accessibilityHint="The base URL of the Fleet Pulse API"
          value={text}
          onChangeText={(value) => {
            setDraft(value);
            setSaved(false);
          }}
          onSubmitEditing={() => void save()}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          textContentType="URL"
          returnKeyType="done"
          placeholder={settings.defaultBaseUrl}
          placeholderTextColor={colors.textSecondary}
          style={{
            minHeight: 44,
            borderWidth: 1,
            borderColor: error ? colors.tones.critical.fg : colors.border,
            borderRadius: radius.md,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            fontSize: 16,
            color: colors.text,
            backgroundColor: colors.background,
          }}
        />
        {error ? (
          <AppText variant="callout" color={colors.tones.critical.fg} accessibilityRole="alert">
            {error}
          </AppText>
        ) : (
          <AppText variant="caption" secondary>
            {`Default: ${settings.defaultBaseUrl}. The Android emulator reaches this computer at 10.0.2.2. Plain http is allowed only for local and private addresses.`}
          </AppText>
        )}
        {saved ? (
          <AppText variant="callout" color={colors.tones.ok.fg} accessibilityLiveRegion="polite">
            Saved.
          </AppText>
        ) : null}
        <View style={{ gap: spacing.sm }}>
          <Button label="Save" onPress={() => void save()} disabled={!parsed.ok || unchanged} />
          <Button
            label="Reset to default"
            variant="secondary"
            onPress={() => void reset()}
            disabled={isDefault && !touched}
          />
        </View>
      </Card>

      <Card>
        <AppText variant="headline">Connection</AppText>
        <AppText variant="caption" secondary>
          {settings.baseUrl}
        </AppText>
        {health.isPending ? (
          <View
            accessible
            accessibilityLabel="Checking connection"
            style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
          >
            <ActivityIndicator color={colors.primary} />
            <AppText>Checking connection</AppText>
          </View>
        ) : health.data ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Icon name="check" size={18} color={colors.tones.ok.fg} />
            <AppText color={colors.tones.ok.fg} style={{ flexShrink: 1 }}>
              {health.data.version
                ? `Connected, server version ${health.data.version}`
                : 'Connected'}
            </AppText>
          </View>
        ) : (
          <View style={{ gap: spacing.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <Icon name="alert" size={18} color={colors.tones.warn.fg} />
              <AppText color={colors.tones.warn.fg} style={{ flexShrink: 1 }}>
                {`Not reachable: ${describeError(health.error).title}`}
              </AppText>
            </View>
            <Button label="Check again" variant="secondary" onPress={() => void health.refetch()} />
          </View>
        )}
      </Card>
    </ScrollView>
  );
}
