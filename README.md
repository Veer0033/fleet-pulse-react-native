# Fleet Pulse for React Native

The Fleet Pulse client as an Expo app in strict TypeScript: devices, a 60-minute temperature chart with the safe band, and an insight card that says whether it came from an AI model or from rules.

<table>
  <tr>
    <td><img src="docs/screenshots/devices-light.png" alt="Devices list, light mode" width="190"></td>
    <td><img src="docs/screenshots/detail-light.png" alt="Device detail with chart and insight, light mode" width="190"></td>
    <td><img src="docs/screenshots/devices-dark.png" alt="Devices list, dark mode" width="190"></td>
    <td><img src="docs/screenshots/detail-insight-dark.png" alt="Chart and insight card, dark mode" width="190"></td>
    <td><img src="docs/screenshots/settings-light.png" alt="Settings, light mode" width="190"></td>
  </tr>
</table>

More in [`docs/screenshots/`](docs/screenshots/): Detail and Settings in both modes, and Detail at the
`accessibility-extra-large` text size. All were taken from Release builds on the iPhone Air simulator
(iOS 26.5 runtime) against the mock API.

## Why it exists

Fleet Pulse is one small product built in several stacks against one API contract: simulated cold-chain
sensors (temperature, humidity, battery, signal) and an insight per device. This is the React Native
version. It is a portfolio piece, so the data is simulated and there is no real device or customer data.
I wanted to see what Expo's current workflow costs and gives on a small app that has to behave like a
native one: native tabs, large titles, dark mode, system text size, a chart with a text alternative.

## What it does

- **Devices:** name, location, a status chip (OK, WARN or OFFLINE: color plus text plus icon), latest
  temperature, battery, signal and time since the last reading. Pull to refresh. Refreshes every 30
  seconds, but only while the screen is focused and the app is in the foreground.
- **Device detail:** current values, a line chart of the last 60 minutes with the 2 to 8 degrees C band
  shaded and readings outside it marked, and the insight card: severity, summary, anomalies,
  recommended actions and a badge: "AI" when the server says `claude` wrote it, "Rules" when it says
  `rules`. The chart and the insight are separate requests, so a slow insight does not hold up the chart.
- **Settings:** the server base URL, validated and saved on the device, with "Reset to default"
  (`http://localhost:8080`) and a connection check against `/health`.
- Loading, empty and error states with Retry on every screen. Dark mode follows the system. Text follows
  the system text size, and so do the icons and the chart labels. The chart has a text summary for screen
  readers (minimum, maximum, latest).

## Architecture and key decisions

```text
src/app        Expo Router routes, thin: each file renders one screen
src/features   screens (devices, detail, settings)
src/ui         themed components: chip, chart, insight card, state views
src/hooks      visibility (focus + app state), pull to refresh
src/providers  dependency injection: API client, settings, clock, theme
src/data       zod schemas, HTTP client, fake client, base URL rules, settings store, query hooks
src/domain     plain TypeScript: types, formatting, status mapping, chart geometry, descriptions
```

Dependencies point downward. `domain` imports nothing from React. Screens get the API through a context,
so tests render the real routes with a fake client that serves the contract fixtures. The contract
(`api/openapi.yaml`, version 1.0.0) and fixtures are vendored; see [`api/README.md`](api/README.md).

- [ADR 0001](docs/adr/0001-expo-with-generated-native-projects.md): Expo with a generated `ios/` folder,
  not a bare React Native project. `ios/` is git-ignored and recreated with `npm run prebuild`.
- [ADR 0002](docs/adr/0002-server-state-with-tanstack-query.md): server state in TanStack Query, no
  global store; the 30 second refresh and the "only while visible" rule.
- [ADR 0003](docs/adr/0003-chart-drawn-with-react-native-svg.md): the chart is drawn with
  `react-native-svg` from a pure, unit-tested geometry function.

Security decisions: the base URL is validated (http or https only, no credentials, query or fragment;
plain `http` only for localhost, loopback, private ranges, `10.0.2.2` and `.local` names). The generated
iOS project has App Transport Security on with `NSAllowsLocalNetworking`, so `http://localhost` works and
arbitrary cleartext hosts do not. Responses are validated with zod before they reach a screen. No keys or
secrets exist in the app: it only reads from the API.

Versions in use (looked up on npm on 2026-12-22; the SDK's pin wins where they differ, see
[`docs/stack-notes.md`](docs/stack-notes.md)):

| Package                                   | Used              | npm latest then    | Note                                           |
| ----------------------------------------- | ----------------- | ------------------ | ---------------------------------------------- |
| expo                                      | ~58.1.5           |                    | SDK 58, New Architecture and Hermes by default |
| react-native                              | 0.88.2            | 0.89.1             | SDK 58's version                               |
| react, react-dom                          | 19.3.0            | 19.3.1             | SDK 58's version                               |
| expo-router                               | ~58.1.2           |                    | file-based routes, native tabs                 |
| @tanstack/react-query                     | ^5.108.9          | same               |                                                |
| zod                                       | ^4.6.7            | same               |                                                |
| react-native-svg                          | 15.16.0           | 15.16.2            | SDK 58's version                               |
| @react-native-async-storage/async-storage | 2.2.0             | 3.2.1              | SDK 58's version                               |
| typescript                                | ~6.0.3            | 7.1.2              | SDK 58's version                               |
| jest, jest-expo                           | ~30.5.2, ~58.0.18 |                    |                                                |
| @testing-library/react-native             | ^14.1.1           | same               |                                                |
| eslint, prettier                          | ^9.39.5, ^3.10.3  | 10.17.0 for eslint | `expo install` chose ESLint 9                  |

`npx expo install --check` and `npx expo-doctor` (20 of 20 checks) pass at this commit. I did not try the
newer versions in the "latest" column.

## Results

Measured on an Apple M5 Pro (15 cores, 24 GB), macOS 26.6.2, Xcode 27.3, Node 26.3.0, npm 11.16.0,
CocoaPods 1.17.0, with other builds running on the machine. CI has not run yet.

| What                                         | Result                                                                                                                          | How                                                                                                                          |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Tests                                        | 179 passed, 14 suites, 0 failed                                                                                                 | `npx jest`                                                                                                                   |
| Test run time                                | 1.8 to 3.5 s warm (it varied with other load); 10.8 s the first time in a fresh clone                                           | Jest's own "Time:" line                                                                                                      |
| Type check, lint, format                     | clean, no warnings                                                                                                              | `npx tsc --noEmit`, `npx eslint . --max-warnings 0`, `npx prettier --check .`                                                |
| Whole check from a fresh clone               | 17.6 s wall (after install)                                                                                                     | `npm run check`                                                                                                              |
| Deliberate bugs caught                       | 24 of 24                                                                                                                        | `python3 -I scripts/break-check.py` (73 s): applies each bug to the source, expects a test to fail, restores the file        |
| Install, empty npm cache                     | 97.8 s, 1348 packages, 781 MB `node_modules`                                                                                    | `npm ci --cache <empty dir>`                                                                                                 |
| Install, warm npm cache                      | 13.1 s                                                                                                                          | `npm ci`                                                                                                                     |
| Prebuild (generate `ios/`, install pods)     | 24 to 30 s warm; 1 min 49 s the first time on this machine                                                                      | `npm run prebuild`                                                                                                           |
| Release build, empty DerivedData             | 179 to 187 s, 0 errors, 2 warnings                                                                                              | `npx expo run:ios --configuration Release` (187.2 s with `/usr/bin/time`; 179 s from file timestamps in the clean-clone run) |
| iOS JS bundle (Hermes bytecode)              | 3,606,026 bytes (3.6 MB); `dist/` 3.5 MB; export 6.6 s                                                                          | `npx expo export --platform ios --output-dir dist`                                                                           |
| Same bundle as plain JavaScript              | 2,415,968 bytes                                                                                                                 | `npx expo export --platform ios --no-bytecode`                                                                               |
| Release `.app` (simulator, arm64 and x86_64) | 82,144 KB (about 80 MiB) by `du -sk`; executable 25.7 MB (12.6 MB for arm64 alone); `Frameworks/` 52 MB; `main.jsbundle` 3.6 MB | `du -sk`, `lipo -thin`                                                                                                       |
| Source                                       | 2,721 lines in 39 files under `src/` (domain 419, data 623, providers 166, hooks 68, ui 911, features 459, app 75)              | `find src -name '*.ts*' \| xargs cat \| wc -l`                                                                               |
| Tests, as code                               | 1,758 lines in 16 files under `__tests__/`                                                                                      | same command                                                                                                                 |

Notes on the numbers: the `.app` size is a simulator build with both CPU architectures, not an App Store
build; I did not make a device or IPA build, so I have no device size. The DerivedData folder for the
project is 4.9 GB. I did not record the CocoaPods cache state before the first prebuild.

What I ran on the simulator (iPhone Air, iOS 26.5 runtime, Release build, mock API on
`http://localhost:8099`): save a base URL in Settings and see "Connected, server version mock"; the
Devices list with all three statuses and a low-battery device; Detail with the chart, band, outside-range
markers and an insight with the "Rules" badge; light and dark mode; the `accessibility-extra-large` text
size; relaunch with the saved URL. The "AI" badge is covered by tests (fixture with `source: claude`)
but the mock server only serves `rules` insights, so I never saw it on the device.

## Run it

Prerequisites (versions I used): macOS with Xcode 27.3 and an iOS simulator, Node 26.3.0, npm 11.16.0,
CocoaPods 1.17.0 (`pod` needs `LANG=en_US.UTF-8` in the shell). Nothing is installed globally.

```sh
git clone https://github.com/Veer0033/fleet-pulse-react-native.git
cd fleet-pulse-react-native
npm ci
npm run check                       # tsc, eslint, prettier, jest (179 tests)
npx expo export --platform ios --output-dir dist   # optional: the JS bundle on its own
```

The app needs a server that implements `api/openapi.yaml`. The Fleet Pulse workspace has a mock that
serves the contract fixtures (it is not part of this repository):

```sh
node <fleet-pulse>/tools/mock-server.mjs 8099
```

Build and launch on a simulator. Find the id with `xcrun simctl list devices`; the `--port` keeps Metro off
port 8081 (a Release build still starts it while the command runs):

```sh
LANG=en_US.UTF-8 npm run prebuild   # generates ios/ (git-ignored) and installs pods
npx expo run:ios --device <simulator UDID> --configuration Release --port 8097
```

In the app open Settings, enter `http://localhost:8099` and press Save. The simulator reaches the host as
`localhost`. To bake in a different default instead of typing it, set `EXPO_PUBLIC_API_BASE_URL` when you
build (covered by unit tests; I did not run a build with it). `npm start` for a Metro dev server and Expo
Go were not tried.

## Built with AI

I drafted this repository with Claude Code (a coding agent) from a written brief: the architecture, code,
tests, ADRs and this README. What was checked by running: type check, lint and the test suite; each test
was shown to fail by a deliberate bug (`scripts/break-check.py`); the app was built in Release mode and
used on a simulator, and the screenshots were looked at one by one. One real miss that I caught by running:
the loading, error and empty screens were drawn underneath the large-title header, so the title overlapped
the message, while the type check and all 174 tests passed. A second one, found at the `accessibility-extra-large` text size:
the chart's time labels ran into each other. Both are fixed and have tests. The code has not yet been read
line by line by the owner.

## Limitations and what I would do next

- Only iOS was built and run, and only as a Release build on a simulator. Android was not generated or
  tried; the tab icons come from SF Symbols and have no Android counterpart yet. No physical device.
- CI has not run yet. `.github/workflows/ci.yml` runs the same commands I ran locally (check, install
  check, iOS export) on Ubuntu; its macOS build job is manual only and was never run.
- The chart has no zoom, pan or tooltip. Relative times ("1 min ago") are English only.
- No end-to-end test driving the real app (Maestro or Detox). The component tests render the real route
  files with a fake client; they do not exercise native code.
- The app links `react-native-reanimated`, worklets and gesture-handler through Expo Router's dependencies
  without using them (see `docs/stack-notes.md`). I did not measure what excluding them would save.
- The AI badge was not seen on a device, because the mock only returns rule-based insights.
- The mock server in the workspace shifts synthetic readings twice for every device except `dev-002`, so
  those devices' chart time labels are hours off; the screenshots use `dev-002` (see `docs/stack-notes.md`).
- The React Compiler and typed routes are off. `npm audit` reports 39 issues in build tooling that I did
  not triage.
- Next: try the build without the unused native modules, add a Maestro flow, run the macOS CI job once,
  and try the Android target.

## License

MIT. See [LICENSE](LICENSE).
