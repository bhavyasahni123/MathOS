# Performance measurements - 17 December 2026

These are exploratory measurements, not a production improvement guarantee. The local baseline already included the previous server-rendering, cache, authentication, and autosave optimizations. It predates this obsidian UI redesign. No pre-optimization benchmark exists.

## Local production builds

- Chrome headless, no CPU or network throttling, five samples per route and viewport.
- Fresh browser context per sample; same machine and production server on localhost. Five-sample medians are reported. Browser startup, machine load, and font loading were not rigorously controlled.
- The 390px viewport simulates screen dimensions only, not phone hardware.
- No local database configuration was present. Homepage measurements cover its explicit configuration-unavailable state, not populated database-backed content. Login measurements are unauthenticated.
- LCP is observed for 1.2 seconds after page load; late changes after that window are not captured.

| Route / viewport        | TTFB before / after | LCP before / after | CLS before / after | JS KiB before / after |
| ----------------------- | ------------------- | ------------------ | ------------------ | --------------------- |
| `/` / 1440px            | 16 / 5 ms           | 232 / 228 ms       | 0 / 0              | 145 / 149             |
| `/admin/login` / 1440px | 78 / 13 ms          | 344 / 256 ms       | 0 / 0              | 146 / 148             |
| `/` / 390px             | 34 / 5 ms           | 1056 / 240 ms      | 0 / 0              | 145 / 145             |
| `/admin/login` / 390px  | 155 / 13 ms         | 664 / 168 ms       | 0 / 0              | 146 / 143             |

Desktop homepage LCP is effectively unchanged in this sample. Mobile viewport LCP was lower in the second run, but the baseline had wide variation: 248-4164 ms versus 144-248 ms afterward. This small uncontrolled comparison cannot establish causation or a reliable speedup percentage. JS values are encoded JavaScript resource body sizes observed within the measurement window, not total site size.

## Existing Vercel deployment

Target: https://math-os-topaz.vercel.app. Five sequential unauthenticated Node fetch requests per route from this machine, without cache-busting or deployment changes. Header time includes network/connection setup and redirects; it is not server processing time or browser LCP. The redesigned code has not been deployed.

| Route          | First response headers | Median response headers | Observed Vercel cache |
| -------------- | ---------------------- | ----------------------- | --------------------- |
| `/`            | 1182 ms                | 56 ms                   | HIT                   |
| `/library`     | 5624 ms                | 537 ms                  | MISS                  |
| `/admin/login` | 281 ms                 | 262 ms                  | MISS                  |

All 15 live HTTP responses were 200. The initial library request was much slower than later requests. These measurements do not identify how much time was network, function startup, cache access, or PostgreSQL work. Production traces and region verification are needed before attributing the delay.

## Reproduce

From the inner application folder, run `npm.cmd run build` and `npm.cmd run start`. In a second terminal run:

```powershell
node scripts/measure-performance.mjs current
node scripts/measure-live.mjs
```

Generated results go to `test-results/performance/`. The original samples for this report are in [performance-samples.json](performance-samples.json). The local script requires the installed Playwright Chrome channel. Live requests are read-only and never log in.

## Remaining acceptance work

- Restore the existing local environment configuration securely; do not initialize or reset credentials.
- Measure a populated library, a long published article with images/diagrams, and authenticated navigation, autosave, and publish latency using an isolated test database.
- Check Vercel compute placement against the intended Neon branch region.
- Collect real mobile-device and network-throttled measurements, including long tasks and interaction latency.
- Repeat production measurements after an explicitly authorized deployment.
