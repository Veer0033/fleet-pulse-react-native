import { useState } from 'react';
import { useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { buildChartModel, describeSeries } from '@/domain/chart';
import { formatTemperature } from '@/domain/format';
import { SAFE_BAND, type Reading } from '@/domain/types';

import { AppText } from './app-text';
import { spacing, useTheme } from './theme';

interface TemperatureChartProps {
  readings: readonly Reading[];
  /** End of the window, epoch ms. Normally the readings response's `to`. */
  windowEndMs: number;
  windowMinutes: number;
}

// Screen padding + card padding + card border, on both sides.
const FALLBACK_INSET = 2 * (spacing.lg + spacing.lg + 1);
const BASE_HEIGHT = 200;
const BASE_LABEL = 11;

/**
 * Temperature over time with the safe band shaded, drawn directly with react-native-svg.
 * Geometry comes from `buildChartModel` (pure, unit tested). The drawing is hidden from screen
 * readers and replaced by one text summary: minimum, maximum, latest.
 */
export function TemperatureChart({ readings, windowEndMs, windowMinutes }: TemperatureChartProps) {
  const { colors } = useTheme();
  const { fontScale, width: windowWidth } = useWindowDimensions();
  const [measuredWidth, setMeasuredWidth] = useState(0);
  // Seen once on a device and not reproduced: the chart area stayed blank on a cold start while the
  // rest of the card was loaded, which fits a layout event that never arrived (width stayed 0).
  // Until a measurement arrives, draw at the width this screen normally gives the chart (window
  // minus screen and card padding); the real measurement replaces it.
  const width = measuredWidth > 0 ? measuredWidth : Math.max(0, windowWidth - FALLBACK_INSET);

  // Axis labels are SVG text, which the OS does not scale; follow the font scale by hand, capped.
  const scale = Math.min(Math.max(fontScale, 1), 1.5);
  const labelSize = BASE_LABEL * scale;
  const height = BASE_HEIGHT * Math.min(scale, 1.25);

  const onLayout = (event: LayoutChangeEvent) =>
    setMeasuredWidth(Math.floor(event.nativeEvent.layout.width));

  const model =
    width > 0
      ? buildChartModel({
          readings,
          windowEndMs,
          windowMinutes,
          width,
          height,
          // A label like "10:07 PM" is about 4.5 em wide; leave room so labels never touch.
          minLabelSpacing: labelSize * 6,
          padding: {
            top: labelSize,
            right: spacing.md,
            bottom: labelSize * 2,
            left: labelSize * 3,
          },
        })
      : null;

  const summary = describeSeries(readings, windowMinutes);
  const latest = model?.points[model.points.length - 1];

  return (
    <View style={{ gap: spacing.sm }}>
      <View
        onLayout={onLayout}
        accessible
        accessibilityRole="image"
        accessibilityLabel={summary}
        style={{ height }}
      >
        {model ? (
          <Svg width={width} height={height} importantForAccessibility="no-hide-descendants">
            <Rect
              testID="chart-band"
              x={model.band.x}
              y={model.band.y}
              width={model.band.width}
              height={model.band.height}
              fill={colors.chart.band}
            />
            {model.yTicks.map((tick) => (
              <Line
                key={`y${tick.value}`}
                x1={model.plot.left}
                x2={model.plot.right}
                y1={tick.y}
                y2={tick.y}
                stroke={colors.chart.grid}
                strokeWidth={1}
              />
            ))}
            {[model.band.y, model.band.y + model.band.height].map((y, i) => (
              <Line
                key={`edge${i}`}
                x1={model.plot.left}
                x2={model.plot.right}
                y1={y}
                y2={y}
                stroke={colors.chart.bandEdge}
                strokeWidth={1}
                strokeDasharray="4 4"
              />
            ))}
            {model.yTicks.map((tick) => (
              <SvgText
                key={`yl${tick.value}`}
                x={model.plot.left - 6}
                y={tick.y + labelSize * 0.35}
                fontSize={labelSize}
                fill={colors.chart.axisText}
                textAnchor="end"
              >
                {tick.value}
              </SvgText>
            ))}
            {model.xTicks.map((tick, i) => (
              <SvgText
                key={`xl${i}`}
                x={tick.x}
                y={model.plot.bottom + labelSize * 1.4}
                fontSize={labelSize}
                fill={colors.chart.axisText}
                textAnchor={i === 0 ? 'start' : i === model.xTicks.length - 1 ? 'end' : 'middle'}
              >
                {tick.label}
              </SvgText>
            ))}
            <Path
              testID="chart-line"
              d={model.linePath}
              stroke={colors.chart.line}
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
              fill="none"
            />
            {model.points
              .filter((p) => p.outside)
              .map((p) => (
                <Circle key={p.at} cx={p.x} cy={p.y} r={3.5} fill={colors.chart.outside} />
              ))}
            {latest ? (
              <Circle
                cx={latest.x}
                cy={latest.y}
                r={5}
                fill={latest.outside ? colors.chart.outside : colors.chart.line}
                stroke={colors.surface}
                strokeWidth={2}
              />
            ) : null}
          </Svg>
        ) : null}
      </View>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          columnGap: spacing.lg,
          rowGap: spacing.xs,
        }}
      >
        <LegendItem
          swatch={
            <View
              style={{
                width: 14,
                height: 10,
                backgroundColor: colors.chart.band,
                borderWidth: 1,
                borderColor: colors.chart.bandEdge,
              }}
            />
          }
          label={`Safe range ${SAFE_BAND.minC} to ${SAFE_BAND.maxC} °C`}
        />
        <LegendItem
          swatch={
            <View
              style={{
                width: 10,
                height: 10,
                borderRadius: 5,
                backgroundColor: colors.chart.outside,
              }}
            />
          }
          label="Outside range"
        />
        {latest ? (
          <AppText
            variant="caption"
            secondary
          >{`Latest ${formatTemperature(latest.temperatureC)}`}</AppText>
        ) : null}
      </View>
    </View>
  );
}

function LegendItem({ swatch, label }: { swatch: React.ReactNode; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
      {swatch}
      <AppText variant="caption" secondary>
        {label}
      </AppText>
    </View>
  );
}
