import { contrastRatio, darkPalette, lightPalette, type Palette } from '@/ui/theme';

const palettes: [string, Palette][] = [
  ['light', lightPalette],
  ['dark', darkPalette],
];

describe('contrastRatio', () => {
  it('matches the WCAG reference values', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
    // Same pair in either order.
    expect(contrastRatio('#767676', '#FFFFFF')).toBeCloseTo(contrastRatio('#FFFFFF', '#767676'), 5);
    expect(contrastRatio('#767676', '#FFFFFF')).toBeGreaterThan(4.5);
  });
});

describe.each(palettes)('%s palette meets WCAG AA', (_name, p) => {
  it('body text on the screen and on cards is at least 4.5:1', () => {
    expect(contrastRatio(p.text, p.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(p.text, p.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(p.textSecondary, p.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(p.textSecondary, p.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it('every status and severity chip text on its chip is at least 4.5:1', () => {
    for (const [tone, colors] of Object.entries(p.tones)) {
      expect({ tone, ratio: contrastRatio(colors.fg, colors.bg) >= 4.5 }).toEqual({
        tone,
        ratio: true,
      });
    }
  });

  it('tone text is readable directly on a card (error and success messages)', () => {
    for (const tone of ['ok', 'warn', 'critical'] as const) {
      expect(contrastRatio(p.tones[tone].fg, p.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(p.tones[tone].fg, p.background)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('buttons and the AI badge: primary on surface, and text on a primary button', () => {
    expect(contrastRatio(p.primary, p.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(p.onPrimary, p.primary)).toBeGreaterThanOrEqual(4.5);
  });

  it('chart marks are at least 3:1 against the card, as graphics require', () => {
    expect(contrastRatio(p.chart.line, p.surface)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(p.chart.outside, p.surface)).toBeGreaterThanOrEqual(3);
  });
});
