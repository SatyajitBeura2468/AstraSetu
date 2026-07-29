# Architecture

AstraSetu is a Next.js App Router application built as a local-first observatory. UI routes consume stable provider contracts rather than calling upstream services directly.

## Runtime layers

- `src/app`: routes, metadata, API boundary, and server-side validation.
- `src/data/providers`: astronomy, weather, space weather, launches, satellites, imagery, and curated archive adapters.
- `src/lib/providers`: timeout, retry, schema-validation, cache, fallback, and error-normalization runtime.
- `src/lib/visibility`: inspectable weighted observing and object scores.
- `src/features`: route-specific command, atlas, mission, lab, observatory, notebook, quest, and settings experiences.
- `src/store`: versioned local persistence, migration, activity history, and derived streaks.

## Provider envelope

Every provider returns a `DataEnvelope<T>` with source, fetched/observed/source-updated timestamps, freshness class, cache age, stale/fallback flags, provider state, and a public-safe warning. The registry composes those envelopes into the Command snapshot without erasing provider-specific provenance.

External JSON is validated with Zod. Requests use abortable timeouts, one transient retry, server cache hints, a last-good in-memory cache, and a labelled static or calculated fallback. Failures log provider identifiers and timing, never observer coordinates or query strings.

## State and privacy

Zustand persistence is schema version 2. Profiles, settings, discoveries, notebook entries, simulations, quest steps, and activities remain in browser storage. Streaks are derived from dated activities instead of being fixed counters. Import is size-bounded and field-sanitized.

## Offline and performance

The service worker precaches the route shell and stores only successful same-origin API responses. The star canvas caps device-pixel ratio, reduces density for data-saver/reduced modes, disables pointer work on coarse devices, and pauses in hidden tabs.
