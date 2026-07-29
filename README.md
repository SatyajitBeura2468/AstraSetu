<h1 align="center">AstraSetu</h1>

<p align="center">
  A local-first living observatory connecting observer-aware sky planning, launch windows, space weather, mission history, educational simulations, and a private field notebook.
</p>

<p align="center">
  <a href="https://astra-setu.vercel.app"><strong>Open AstraSetu</strong></a>
</p>

## What is now real

- Command Deck assembles a sourced observer timeline from local astronomy, weather, space weather, launches, satellite elements, Earth imagery, and local activity.
- Night Observatory calculates altitude/azimuth, rise/set, twilight, Moon separation, weighted object scores, weather factors, and bounded ISS/AstroSat pass geometry.
- Mission Control separates Launch Library 2 schedules from the curated historical archive and exports source-linked calendar events.
- Cosmic Atlas adds current observer context without replacing its curated science reference.
- Simulation Lab has five deterministic educational models, play/pause, time scale, presets, comparison state, and notebook handoff.
- Progress is derived from real dated actions and stored locally with versioned migration.
- Settings provides explicit validated saves, geolocation only on request, provider health, cache controls, safe import, complete export, data saver, contrast, reduced motion, and observer red mode.
- Mobile uses five fixed primary destinations plus a keyboard-contained More sheet.
- The production service worker caches the route shell and successful API snapshots for honest offline continuity.

## Data contract

All providers return a typed envelope containing provenance, observed/fetched/source-updated timestamps, freshness class, cache age, provider health, stale/fallback state, and a public warning. Upstream JSON is Zod-validated and protected by timeouts, one transient retry, server caching, and last-good fallback.

See [data sources](docs/data-sources.md) for exact providers, cache windows, caveats, and fallbacks.

## Stack

Next.js 15.5.21, React 19, TypeScript, Tailwind CSS, Zustand, Zod, astronomy-engine, satellite.js, Framer Motion, Vitest, Playwright, and axe.

## Local development

Node 22 is the supported runtime.

```bash
npm ci
npm run dev
```

No secret is required. Copy `.env.example` only for an optional Launch Library 2 key or protected maintenance revalidation.

## Release gates

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run analyze:bundle
npm run test:e2e
npm run test:a11y
```

CI runs the same type, lint, unit, build, Chromium flow, and accessibility gates.

## Truthful limitations

- Satellite passes are geometry estimates from orbital elements, not visibility guarantees.
- Launch schedules can move and must be verified with the linked provider before travel.
- Low-latitude aurora claims are not inferred from global space-weather indices.
- Atlas and historical mission narratives are curated references.
- Simulations explain relationships; they are not mission-grade solvers.
- External providers can fail. AstraSetu labels cached/static fallback instead of presenting it as live.
- Explorer data is local to the browser and is not cloud-synced.

Architecture, testing, visual design, and roadmap notes live in [`docs/`](docs/).
