# Testing and release gates

Use Node 22.

```bash
npm ci
npm run typecheck
npm run lint
npm test
npm run build
npm run analyze:bundle
npx playwright install chromium
npm run test:e2e
npm run test:a11y
```

Unit coverage protects simulations, notebook transforms, search/quests, API envelopes, and launch rendering. Playwright covers the Command-to-Observatory flow, the five-item mobile navigation, focusable More sheet, explicit settings save, and serious/critical WCAG 2 A/AA issues with axe.

Manual release QA still checks launch, command, atlas, missions, lab, observatory, notebook, quests, and settings at 390, 768, 1280, 1440, and wide desktop widths. Verify keyboard focus, reduced motion, provider fallback language, offline shell behavior, and no horizontal overflow.
