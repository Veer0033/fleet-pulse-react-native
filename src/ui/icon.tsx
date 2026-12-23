import { useWindowDimensions } from 'react-native';
import Svg, { Circle, Path, Polygon, Rect } from 'react-native-svg';

import type { IconName } from '@/domain/format';

/** Icons sit next to text, so they follow the text size: font scale, floored at 1 and capped at 2. */
export function useIconScale(): number {
  const { fontScale } = useWindowDimensions();
  return Math.min(Math.max(fontScale, 1), 2);
}

interface IconProps {
  name: IconName;
  size?: number;
  color: string;
}

/** Small stroke icons on a 24 by 24 grid. Decorative: the text next to them carries the meaning. */
export function Icon({ name, size = 16, color }: IconProps) {
  const px = size * useIconScale();
  return (
    <Svg
      width={px}
      height={px}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      {name === 'check' && <Path d="M5 12.5l4.5 4.5L19 7.5" />}
      {name === 'alert' && (
        <>
          <Path d="M12 3.5L22 20.5H2L12 3.5Z" />
          <Path d="M12 10v4.5M12 17.6v.1" />
        </>
      )}
      {name === 'offline' && (
        <>
          <Path d="M2.5 9.5a14 14 0 0 1 19 0M6 13a9 9 0 0 1 12 0M9.4 16.4a4 4 0 0 1 5.2 0" />
          <Path d="M12 19.8v.1M3 3l18 18" />
        </>
      )}
      {name === 'info' && (
        <>
          <Circle cx={12} cy={12} r={9.5} />
          <Path d="M12 11v6M12 7.4v.1" />
        </>
      )}
      {name === 'critical' && (
        <>
          <Polygon points="8,3 16,3 21,8 21,16 16,21 8,21 3,16 3,8" />
          <Path d="M12 7.5v5.5M12 16.4v.1" />
        </>
      )}
      {name === 'chevron' && <Path d="M9 5.5l6.5 6.5L9 18.5" />}
    </Svg>
  );
}

/** Battery outline with a fill proportional to the charge. */
export function BatteryGlyph({
  pct,
  color,
  size = 18,
}: {
  pct: number;
  color: string;
  size?: number;
}) {
  const fillWidth = (Math.max(0, Math.min(100, pct)) / 100) * 15;
  const px = size * useIconScale();
  return (
    <Svg
      width={px * 1.4}
      height={px}
      viewBox="0 0 28 18"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      <Rect x={1} y={3} width={22} height={12} rx={3} stroke={color} strokeWidth={2} fill="none" />
      <Rect x={24.5} y={7} width={2.5} height={4} rx={1} fill={color} />
      <Rect x={4.5} y={6.5} width={fillWidth} height={5} rx={1} fill={color} />
    </Svg>
  );
}

/** Four ascending bars; `bars` of them are filled. */
export function SignalGlyph({
  bars,
  color,
  size = 18,
}: {
  bars: number;
  color: string;
  size?: number;
}) {
  const px = size * useIconScale();
  return (
    <Svg
      width={px}
      height={px}
      viewBox="0 0 18 18"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      {[0, 1, 2, 3].map((i) => (
        <Rect
          key={i}
          x={1 + i * 4.4}
          y={15 - (i + 1) * 3.6}
          width={3}
          height={(i + 1) * 3.6}
          rx={1}
          fill={color}
          opacity={i < bars ? 1 : 0.28}
        />
      ))}
    </Svg>
  );
}
