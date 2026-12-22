import { View } from 'react-native';

import {
  anomalyLabel,
  formatClock,
  formatDateTime,
  severityPresentation,
  sourcePresentation,
} from '@/domain/format';
import type { Insight } from '@/domain/types';

import { AppText } from './app-text';
import { Card } from './card';
import { Icon } from './icon';
import { radius, spacing, useTheme } from './theme';

/** The "AI" or "Rules" badge. The brief requires it to be visible whenever an insight is shown. */
export function SourceBadge({ source, model }: Pick<Insight, 'source' | 'model'>) {
  const { colors } = useTheme();
  const badge = sourcePresentation(source, model);
  return (
    <View
      accessible
      accessibilityLabel={badge.spoken}
      testID="insight-source-badge"
      style={{
        borderRadius: radius.sm,
        borderWidth: 1.5,
        borderColor: colors.primary,
        paddingHorizontal: spacing.sm,
        paddingVertical: 2,
      }}
    >
      <AppText variant="caption" color={colors.primary} style={{ fontWeight: '700' }}>
        {badge.label}
      </AppText>
    </View>
  );
}

export function SeverityPill({ severity }: Pick<Insight, 'severity'>) {
  const { colors } = useTheme();
  const presentation = severityPresentation(severity);
  const tone = colors.tones[presentation.tone];
  return (
    <View
      accessible
      accessibilityLabel={`Severity ${presentation.label}`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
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

export function InsightCard({ insight }: { insight: Insight }) {
  const { colors } = useTheme();
  return (
    <Card testID="insight-card">
      <View
        style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm }}
      >
        <AppText variant="headline" style={{ flexGrow: 1 }}>
          Insight
        </AppText>
        <SeverityPill severity={insight.severity} />
        <SourceBadge source={insight.source} model={insight.model} />
      </View>

      <AppText>{insight.summary}</AppText>

      {insight.anomalies.length > 0 ? (
        <View style={{ gap: spacing.sm }}>
          <AppText variant="caption" secondary style={{ fontWeight: '700' }}>
            ANOMALIES
          </AppText>
          {insight.anomalies.map((anomaly, i) => (
            <View key={`${anomaly.kind}-${i}`} accessible style={{ gap: 2 }}>
              <AppText variant="callout" style={{ fontWeight: '600' }}>
                {anomalyLabel(anomaly.kind)}
                {anomaly.at ? ` since ${formatClock(anomaly.at)}` : ''}
              </AppText>
              <AppText variant="callout" secondary>
                {anomaly.detail}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}

      {insight.recommendedActions.length > 0 ? (
        <View style={{ gap: spacing.sm }}>
          <AppText variant="caption" secondary style={{ fontWeight: '700' }}>
            RECOMMENDED ACTIONS
          </AppText>
          {insight.recommendedActions.map((action, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: spacing.sm }}>
              <AppText variant="callout" color={colors.primary} accessibilityElementsHidden>
                {'•'}
              </AppText>
              <AppText variant="callout" style={{ flex: 1 }}>
                {action}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}

      <AppText variant="caption" secondary>
        {`Generated ${formatDateTime(insight.generatedAt)}`}
        {insight.source === 'claude' && insight.model ? ` by ${insight.model}` : ''}
      </AppText>
    </Card>
  );
}
