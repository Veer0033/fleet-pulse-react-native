import { createContext, useContext, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import type { Tone } from '@/domain/format';

export interface ToneColors {
  /** Text and icon color. */
  fg: string;
  /** Background the text sits on. */
  bg: string;
}

export interface Palette {
  background: string;
  surface: string;
  text: string;
  textSecondary: string;
  border: string;
  primary: string;
  onPrimary: string;
  tones: Record<Tone, ToneColors>;
  chart: {
    line: string;
    band: string;
    bandEdge: string;
    grid: string;
    axisText: string;
    /** Marker for readings outside the safe range. */
    outside: string;
  };
}

export const lightPalette: Palette = {
  background: '#F2F4F8',
  surface: '#FFFFFF',
  text: '#111418',
  textSecondary: '#4A5260',
  border: '#D5DAE2',
  primary: '#0A6EBD',
  onPrimary: '#FFFFFF',
  tones: {
    ok: { fg: '#14632D', bg: '#DDF3E4' },
    warn: { fg: '#8A4B00', bg: '#FFEBCC' },
    offline: { fg: '#4B5563', bg: '#E5E7EB' },
    info: { fg: '#0B5A9C', bg: '#DCEBFA' },
    critical: { fg: '#A31621', bg: '#FDE2E4' },
  },
  chart: {
    line: '#0A6EBD',
    band: 'rgba(30, 150, 80, 0.16)',
    bandEdge: 'rgba(20, 99, 45, 0.55)',
    grid: '#E3E7ED',
    axisText: '#4A5260',
    outside: '#C2410C',
  },
};

export const darkPalette: Palette = {
  background: '#0B0E13',
  surface: '#161B22',
  text: '#F2F5F9',
  textSecondary: '#A9B3C1',
  border: '#2A313C',
  primary: '#5AB0F5',
  onPrimary: '#06121F',
  tones: {
    ok: { fg: '#7EE2A0', bg: '#12331E' },
    warn: { fg: '#FFC66B', bg: '#3A2A05' },
    offline: { fg: '#C0C7D2', bg: '#2A2F38' },
    info: { fg: '#8CC8FF', bg: '#10304F' },
    critical: { fg: '#FF9AA2', bg: '#431418' },
  },
  chart: {
    line: '#5AB0F5',
    band: 'rgba(90, 210, 140, 0.18)',
    bandEdge: 'rgba(126, 226, 160, 0.6)',
    grid: '#252C36',
    axisText: '#A9B3C1',
    outside: '#FFB454',
  },
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

export type Scheme = 'light' | 'dark';

interface Theme {
  scheme: Scheme;
  colors: Palette;
}

const ThemeContext = createContext<Theme | null>(null);

/** Optional: forces a scheme (tests, previews). Without it, `useTheme` follows the system. */
export function ThemeProvider({ scheme, children }: { scheme: Scheme; children: ReactNode }) {
  const value: Theme = { scheme, colors: scheme === 'dark' ? darkPalette : lightPalette };
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const forced = useContext(ThemeContext);
  const system = useColorScheme();
  if (forced) return forced;
  const scheme: Scheme = system === 'dark' ? 'dark' : 'light';
  return { scheme, colors: scheme === 'dark' ? darkPalette : lightPalette };
}

/** WCAG relative luminance contrast ratio of two opaque #RRGGBB colors. */
export function contrastRatio(foreground: string, background: string): number {
  const luminance = (hex: string) => {
    const channel = (i: number) => {
      const v = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
  };
  const [hi, lo] = [luminance(foreground), luminance(background)].sort((a, b) => b - a) as [
    number,
    number,
  ];
  return (hi + 0.05) / (lo + 0.05);
}
