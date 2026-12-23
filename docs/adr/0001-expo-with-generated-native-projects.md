# ADR 0001: Expo with generated native projects, not a bare React Native app

Status: accepted, 2026-12-22

## Context

The client needs three screens, a chart, persisted settings and a list that refreshes. It needs no
custom native code. The choice is between a bare React Native project (the `ios/` and `android/`
folders are source) and Expo with Continuous Native Generation (the folders are generated from
`app.json` and config plugins).

## Decision

Use Expo SDK 58 (React Native 0.88.2, the New Architecture, Hermes) with Expo Router. `ios/` and
`android/` are git-ignored and regenerated with `npm run prebuild`.

## Why

- Versions come as a set. `npx expo install --check` and `npx expo-doctor` verify that React, React
  Native and every native module match the SDK. A hand-picked set of the newest npm versions does not
  (see `docs/stack-notes.md`: npm's latest `react-native` is 0.89.1, the SDK pins 0.88.2).
- The generated project is about the only native code this app has. Keeping it out of git keeps the
  history about the app, and a reader cannot mistake generated Xcode settings for decisions.
- Native tabs and the native stack header come from Expo Router and give the current iOS look
  (Liquid Glass on iOS 26 and later) without custom code.

## Consequences

- A fresh clone needs `npm run prebuild` before it can be built natively (about 2 minutes, CocoaPods
  included). This is documented in the README.
- Any native change has to go through a config plugin. If the app ever needs a module that has no
  plugin, the options are to write one or to commit `ios/` and leave generation behind.
- The build is only as reproducible as the lockfile and the Xcode version. Xcode 27.3 was used here.

## Alternatives not chosen

- Bare React Native CLI: full control, but this app has no use for it, and the upgrade work between
  React Native versions would be mine.
- Expo Go only: no native build, but it hides the real app size and startup, and Expo Go carries a
  fixed set of native modules, so what runs there is not what would ship. Kept as a fallback in case
  the dev build could not be built; it was not needed.
