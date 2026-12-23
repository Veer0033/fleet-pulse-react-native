# Stack notes: Expo SDK 58, React Native 0.88, iOS

Things that surprised me while building this client, with the evidence. Dates are 2026-12-22 and
2026-12-23. Machine: Apple M5 Pro, 15 cores, 24 GB, macOS 26.6.2, Xcode 27.3, Node 26.3.0, npm 11.16.0,
CocoaPods 1.17.0. Other build jobs were running on the same machine most of the time.

## Finding 1: the app links three native libraries its JavaScript never loads

**What I saw.** The first Release build's `Podfile.lock` contained `RNReanimated (4.8.1)`, `RNWorklets`,
`RNGestureHandler (3.5.1)`, `ExpoModulesWorklets` and `ExpoModulesWorkletsAdapter`. Nothing in `src/`
imports `react-native-reanimated`, `react-native-gesture-handler` or `react-native-worklets`
(`grep -rn "reanimated\|gesture-handler\|worklets" src` prints nothing).

**Where they come from.** `npm ls react-native-reanimated react-native-gesture-handler react-native-worklets`:

```text
expo-router@58.1.1
+-- react-native-drawer-layout@4.2.14
|   +-- react-native-gesture-handler@3.5.1 deduped
|   `-- react-native-reanimated@4.8.1 deduped
+-- react-native-gesture-handler@3.5.1
+-- react-native-reanimated@4.8.1
`-- react-native-worklets@0.14.3
expo@58.1.4 -> expo-modules-core@58.2.3 -> react-native-worklets@0.14.3
```

`expo-router` itself marks the three as optional peers, but `react-native-drawer-layout` (a dependency of
`expo-router`) asks for them as ordinary peers, so npm installs them and Expo autolinking compiles them.
This app uses the native stack and native tabs, not a drawer.

**What is in the build.**

- The JS side is clean: I exported a non-bytecode iOS bundle (`expo export --platform ios --no-bytecode`)
  and searched it. `ReanimatedModule`, `NativeReanimated`, `WorkletsModule`, `RNGestureHandlerModule` and
  `createWorkletRuntime` appear 0 times. For comparison `RNSScreen` appears 21 times and `QueryClient` 28.
- The native side is not: the arm64 slice of the Release binary contains 207 strings matching
  `Reanimated`, 218 matching `Worklets` and 103 matching `RNGestureHandler`, and the `.app` has an
  `ExpoModulesWorklets.framework` (332 KB).
- `node_modules` holds about 39 MB for the three packages (12.7 + 19.7 + 7.2 MB by `du -sk`).

**What I did not do.** I did not build a variant that excludes them (`expo.autolinking.exclude`), so I
cannot say how many bytes of the 80 MB app they cost, or whether anything in `expo-router` needs them
at runtime on a path this app does not use. The size of the cost is unmeasured; the fact that they are
linked and unused by this app's code is measured.

## Finding 2: `npx expo install --check` is a moving target, and npm's newest is not the SDK's pin

**Registry latest versus what SDK 58 asks for (checked on 2026-12-22):**

| Package                                   | npm latest | What I use | Where that came from                        |
| ----------------------------------------- | ---------- | ---------- | ------------------------------------------- |
| react-native                              | 0.89.1     | 0.88.2     | The version `expo install` gives for SDK 58 |
| react, react-dom                          | 19.3.1     | 19.3.0     | SDK 58's pin; see Finding 3                 |
| typescript                                | 7.1.2      | ~6.0.3     | SDK 58's pin                                |
| @react-native-async-storage/async-storage | 3.2.1      | 2.2.0      | SDK 58's pin                                |
| react-native-svg                          | 15.16.2    | 15.16.0    | SDK 58's pin                                |
| eslint                                    | 10.17.0    | ^9.39.5    | The range `expo install` chose              |

I used the SDK's versions in every row, because the point of an SDK is that its set was tested
together, and `npx expo install --check` is the quickest way to see that it still is. I did not test
whether the newer versions would work.

**It changes between days.** The set I installed on 2026-12-22 passed `npx expo install --check` and
`npx expo-doctor` (20 of 20). On 2026-12-23 the same check, with no change on my side, asked for new
patch releases: `expo` 58.1.4 to 58.1.5, `expo-router` 58.1.1 to 58.1.2, `expo-linking` 58.0.17 to
58.0.18, `expo-splash-screen` 58.0.15 to 58.0.16, `jest-expo` 58.0.17 to 58.0.18. I ran
`npx expo install --fix` and committed the result; check and doctor pass again. The lockfile is what
keeps a clone reproducible, not the check. The check's answer depends on the date.

## Finding 3: adding `expo-router` with plain npm fails on `react-dom`

`npx expo install expo-router` followed by `npm install` stopped with an `ERESOLVE` error: npm had
added `react-dom@19.3.1`, which wants `react@^19.3.1`, while the SDK pins `react@19.3.0`. The message:
`Found: react@19.3.0 ... Could not resolve dependency: peer react@^19.3.1 from react-dom@19.3.1`.
`npx expo install react-dom` fixed it by installing the SDK's 19.3.0. Anyone adding Expo Router
to a project with plain `npm install` may hit the same error while npm's newest React is ahead of the SDK's.

## Finding 4: tests passed while the app was wrong, twice

Both were found only by running the app on the simulator.

1. **States hidden under the header.** The loading, error and empty views were plain `View`s. The
   native stack's large-title header does not inset plain views, so the title "Devices" was drawn on
   top of the state text. Type check, lint and 174 tests passed. The fix is a `ScrollView` with
   `contentInsetAdjustmentBehavior="automatic"` (`StateScreen` in `src/ui/state-views.tsx`); the tests now
   assert that the state views sit in that scroll view, and the break-check script has a mutation for it.
2. **Chart labels at large text.** At the `accessibility-extra-large` text size the four time labels
   under the chart touched each other ("10:07 PM10:27 PM") and the status chip icon stayed tiny next to
   big text. The chart now keeps 2 to 4 labels depending on how much room they need, and icons scale with
   the font scale. React Native's jest environment reports a font scale of 2, so the component tests can
   assert this without a device.

A related one-off: once, on a cold start, the chart area of a Detail screen stayed empty while the rest
of the screen had loaded. I could not reproduce it in four further cold starts. The cause I think fits is
a layout event that never arrived (the chart draws nothing until it knows its width), so it now draws at
a fallback width first. That is a guess backed by a test, not a proven cause.

## Finding 5: TanStack Query's tracked properties make a naive hook test read stale state

With `renderHook(() => useQuery(...))` and assertions that read `result.current.isError` later, the
result stayed at `pending` after the request had failed. TanStack Query only re-renders for the fields a
component has read, and a test that reads them after the fact has read none during render. The tests
spread the result inside the hook (`tracked = (q) => ({ ...q })`). This is a test-only artifact; the app
reads the fields it needs while rendering.

## Smaller notes

- **`expo run:ios --configuration Release` still starts Metro** and keeps running after the app launches
  (the process prints "Logs for your project will appear below"). With port 8081 reserved on this
  machine I passed `--port 8097`. `--no-bundler` and `--port` are mutually exclusive, so I could not use
  both. The Release `.app` embeds its own bundle (`main.jsbundle`, 3.6 MB), so the app runs without
  Metro; I stopped the Metro process by pid each time.
- **npm 11 prints an `allow-scripts` warning** on every install: `@parcel/watcher` and `fsevents` have
  install scripts that are not covered by `allowScripts`. Nothing failed; I left it alone.
- **`npm audit` reports 39 vulnerabilities** (21 moderate, 18 high; 35 with `--omit=dev`). The high ones I
  looked at are in Expo's build tooling (`@expo/cli`, `@expo/config-plugins`, `xcode`) and in `jsdom`'s
  dependencies. They are not in the shipped app, and I did not triage them or run `npm audit fix`.
- **Uneventful:** `new URL()` works in Hermes on iOS (the base URL validation uses it and saving
  `http://localhost:8099` worked on the device); App Transport Security from `expo prebuild` allows
  plain `http://localhost` with `NSAllowsLocalNetworking` and still blocks arbitrary cleartext hosts;
  the New Architecture and Hermes are the defaults and needed no configuration.
- **The mock server shifts the synthetic readings twice** for every device except `dev-002`
  (`readingsFor` shifts `device.latest.at`, which `shiftDevice` has already shifted). Their chart windows
  end hours in the future and grow as the server stays up: on 2026-12-23 at 09:01 UTC the mock's
  `dev-001` readings ended at 2026-12-24T08:01Z. The app draws what the server says; the Detail
  screenshots use Vaccine Fridge (`dev-002`), which is correct. This is in `fleet-pulse/tools`, which I did
  not change.
