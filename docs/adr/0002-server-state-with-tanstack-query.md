# ADR 0002: Server state in TanStack Query, no global store

Status: accepted, 2026-12-22

## Context

Nearly all state in this app is a copy of what the server says: devices, readings, an insight. It
must load, fail, retry, refresh by pull and on a timer, and refresh only while its screen is visible.
Settings (the base URL) are small, persisted and change rarely.

## Decision

- Server state lives in TanStack Query v5. Each endpoint has one hook in `src/data/queries.ts`.
- The three things on the Detail screen are three queries, so a slow insight cannot hold up the chart
  and each part has its own loading, error and Retry.
- `FleetApi` is an interface. The app injects an HTTP client built with `fetch` and zod; tests inject
  a fake that serves the contract fixtures. Injection is a React context (`ApiProvider`), not a
  singleton, so a test can render a screen with any behavior.
- The 30 second refresh is `refetchInterval`, set to `false` unless the screen is focused and the app
  is in the foreground (`useIsVisible`). Returning to a screen refetches at once if its data is older
  than 30 seconds.
- The base URL is the only app state. It sits in a small context backed by AsyncStorage. The query
  keys contain the base URL, so changing server never shows one server's cached data under another.
- No Redux, Zustand or similar: there is no client-owned state that several screens edit.

## Consequences

- Loading and error handling is the same pattern on every screen.
- TanStack Query tracks which result fields a component reads. A hook test that reads fields after the
  render sees a stale result; the tests spread the result inside the hook (see `stack-notes.md`).
- The visibility rule is tested with fake timers and a mocked focus hook, and on a real navigator in
  the screen tests (the list stops refreshing while a detail screen is open on top of it).

## Alternatives not chosen

- A global store plus hand-written fetching: more code for caching, retry and cancellation, which the
  library already gets right.
- SWR: comparable, but TanStack Query's `refetchInterval` function form, `placeholderData` and
  `focusManager` fit the visibility rule more directly.
