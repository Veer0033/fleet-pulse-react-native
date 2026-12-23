# ADR 0003: Draw the temperature chart with react-native-svg

Status: accepted, 2026-12-22

## Context

The chart is one line over the last 60 minutes, a shaded 2 to 8 degrees C band, a few axis labels and
a marker for readings outside the band. It needs a text alternative for screen readers and a look
that follows light and dark mode and the font scale.

## Decision

Compute the geometry in a pure function, `buildChartModel` in `src/domain/chart.ts` (axis domain,
ticks, pixel positions, the band rectangle, which readings are outside). Draw the result with
`react-native-svg` in `src/ui/temperature-chart.tsx`. A second pure function, `describeSeries`, writes
the accessibility label: minimum, maximum and latest, and whether the latest is inside the band.

## Why

- The part that can be wrong is the arithmetic, and as a pure function it is unit tested without a
  renderer: the newest reading sits on the right edge, 8.0 degrees is inside the band and 8.4 is not,
  the band height matches the domain.
- `react-native-svg` is already a dependency of the Expo ecosystem, and it renders the same on iOS and
  Android. The drawing component is about 215 lines (`src/ui/temperature-chart.tsx`) and the pure geometry
  about 155 (`src/domain/chart.ts`).
- A chart library would bring a second set of defaults to override (axes, gestures, animation, theming)
  and, for the Skia-based ones, a large native dependency, for one static line.

## Consequences

- No pan, zoom or tooltip. Not required by the brief; a library would be the right call if it were.
- The chart first draws at a fallback width (window width minus padding) and switches to the measured
  width when the layout event arrives. This was added after one cold start on a device showed an empty
  chart area, which fits a layout event that never arrived; it was seen once and not reproduced.
- SVG text does not follow the system font scale by itself, so the chart scales axis labels with
  `useWindowDimensions().fontScale`, capped at 1.5, and grows its height with it.
- The SVG is hidden from screen readers (`importantForAccessibility="no-hide-descendants"`) and the
  container carries the summary as its label, so the drawing is never read out as a pile of shapes.
