# MATH/OS

A single-author technical publishing system: a public knowledge library and a private CMS for mathematics, programming, electronics, and AI notes.

**[Live demo](https://math-os-topaz.vercel.app/)** · [Application routes](src/app) · [Server implementation](src/server)

**Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, BlockNote, Neon PostgreSQL, Drizzle, and Cloudinary. [Dependencies and scripts](package.json)

Content follows **Subject > Chapter > Page**. The [author workspace](src/components/admin/EditorWorkspace.tsx) serializes autosaves with version checks; [publishing](src/server/content/admin.ts) creates snapshots transactionally, keeping subsequent draft edits private until the next publish.

## Architecture

```mermaid
flowchart LR
    Author[Author and BlockNote editor] --> Auth[Session and CSRF checks]
    Auth --> Admin[Draft and publishing services]
    Auth --> DB
    Admin --> DB[(Neon PostgreSQL)]
    Reader[Public reader] --> Public[Current published snapshots]
    Public --> DB
    Author --> Media[Authorized media service]
    Reader --> Media
    Media --> DB
    Media --> Cloudinary[Cloudinary authenticated images]
```

The boundaries above correspond to the [editor](src/components/admin/BlockEditor.tsx), [HTTP authorization layer](src/server/http.ts), [content services](src/server/content), and [media service](src/server/media.ts). Database access is [server-only](src/server/db/index.ts); its node-postgres pool supports interactive transactions and attaches to Vercel's runtime lifecycle.

## Implementation and trade-offs

| Area                     | Implementation and consequence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Technical editing**    | [BlockNote integration](src/components/admin/BlockEditor.tsx) defines math, Mermaid, asset, and stable-ID note-link blocks alongside standard text/table/code blocks. A [legacy-document adapter](src/lib/editor-adapter.ts) supports existing documents; [Zod validation](src/lib/editor-validation.ts) constrains structure and URLs. BlockNote supplies editing primitives; the application owns serialization, saving, and publishing.                                                                                                                                                                    |
| **Rendering**            | [Server-rendered equations](src/components/reader/ServerMath.tsx) disable KaTeX trust; [Mermaid diagrams](src/components/reader/MermaidBlock.tsx) use strict mode and sanitized SVG. [Server-side code highlighting](src/components/reader/ServerCodeBlock.tsx) displays code without executing it.                                                                                                                                                                                                                                                                                                           |
| **Data model**           | The [Drizzle schema](src/server/db/schema.ts) combines UUIDs, foreign keys, partial unique slug indexes, ordering, and JSONB documents. [Versioned SQL migrations](drizzle) make schema changes explicit. Hierarchy and publication writes take an exclusive CMS row lock. Autosaves share the hierarchy fence and use per-draft version checks, allowing unrelated draft writes without serializing them on that row. [Transaction wrapper](src/server/content/admin.ts)                                                                                                                                     |
| **Identity and routing** | [Stable `/notes/[id]` resolution](src/app/notes/%5Bid%5D/page.tsx) separates page identity from location. [Rename/move operations](src/server/content/admin.ts) maintain redirects; the [public resolver](src/server/content/public.ts) follows them with bounded traversal. [Migration metadata](src/server/db/schema.ts) retains optional legacy-topic backlinks; topics are no longer required or displayed.                                                                                                                                                                                               |
| **Authentication**       | [Argon2id hashing and token primitives](src/server/auth/crypto.ts), [database sessions and rate limits](src/server/auth/service.ts), and [Origin/CSRF enforcement](src/server/http.ts) protect a single administrator. Sessions have 12-hour absolute and 60-minute idle expiry. The [login route](src/app/api/admin/auth/login/route.ts) sets HttpOnly, SameSite Strict cookies and Secure cookies under HTTPS. Persistent checks cost database round trips; [request-scoped memoization](src/server/auth/page-guard.ts) avoids duplicate page/layout checks without sharing authentication across requests. |
| **Media controls**       | The [media service](src/server/media.ts) checks PNG/JPEG/WebP signatures, enforces a 3 MiB limit, uploads as Cloudinary `authenticated` assets, and blocks deletion while drafts or snapshots reference them. The [delivery endpoint](src/app/api/media/%5Bid%5D/route.ts) proxies signed provider URLs only for an administrator or a current published reference. Private, no-store delivery favors access control over CDN caching; historical references can retain otherwise unused images.                                                                                                              |

Images support saved percentage widths and alignment. Authors insert HTML/CSS/JavaScript visualizations directly into drafts and publish them inline with their notes. The [visualization block](src/components/reader/InteractiveCodeBlock.tsx) supports animation replay and an orbitable 3D reference scene. It starts once when visible (or through its controls), honors reduced-motion preferences, and runs author-written HTML/CSS/JavaScript inside an opaque-origin iframe sandbox with CSP restrictions. [Document validation](src/lib/editor-validation.ts).

## Rendering and publication caching

The [publication cache](src/server/content/published-cache.ts) stores only public directory metadata, published page projections, and resolved public paths. Cache keys are scoped to the database and deployment environment. Successful publication and hierarchy mutations [expire the cache immediately](src/app/api/admin/%5B...path%5D/route.ts); private autosaves do not populate or invalidate it. Browser/CDN responses must revalidate, while draft APIs, admin responses, and media authorization remain uncached. Direct database changes outside the application need explicit invalidation or the five-minute fallback revalidation.

The [rich document renderer](src/components/reader/RichDocument.tsx), [equations](src/components/reader/ServerMath.tsx), and [syntax highlighting](src/components/reader/ServerCodeBlock.tsx) render on the server. Copy controls and reader preferences stay interactive; [Mermaid](src/components/reader/MermaidBlock.tsx) loads when a diagram approaches the viewport. The library drawer retains its previous directory during background refresh. This reduces browser rendering work and repeated database queries without removing authentication checks.

[Session verification](src/server/auth/service.ts) validates credential version and refreshes activity in one SQL statement, retaining database-backed revocation. Draft activity checks use a targeted ancestor join, and publication validates media and linked pages in batches. These changes reduce query counts; production latency still requires measurement.

Quality tooling includes [Vitest](vitest.config.mts) and [Playwright](playwright.config.ts). Their scripts expect a `tests/` directory, which is currently absent from this checkout; restore the test files before running `npm test` or `npm run test:e2e`. Live publishing, production cache invalidation, and region placement still require acceptance checks using the intended environment. No production latency improvement is claimed without those measurements.

For deployment, place Vercel compute close to the configured Neon database. This checkout does not include production credentials or a verified region mapping, so the region is intentionally not hardcoded. No database migration is required for this rendering/cache release.

The obsidian/terracotta interface combines a [lazy-loaded orbital homepage canvas](src/components/reader/OrbitCanvas.tsx), a sidebar-free reader, section navigation, and `Ctrl/Cmd+K` [search over published titles and descriptions](src/components/navigation/SearchPanel.tsx). Canvas motion respects reduced-motion preferences and stops when offscreen. [Measured local and live response times](docs/performance.md) include the methodology, raw samples, and limitations; they do not establish an authenticated production speedup.

## Setup and deployment

Use **Node.js 24.x** and install from the lockfile with `npm ci`. [Runtime requirement](package.json)

Create `.env.local` from [.env.example](.env.example), preserving an existing configured file. Set `APP_ORIGIN=http://localhost:3000`, a random `AUTH_SECRET` of at least 32 characters, a pooled `DATABASE_URL`, and a direct `DATABASE_URL_UNPOOLED` for migrations. Add the three Cloudinary variables for uploads. [Configuration validation](src/server/env.ts) · [Connection selection](src/server/db/connection-options.ts)

For a **new database only**, review the SQL before running:

```bash
npm run db:migrate
npm run admin:setup
```

[Setup](scripts/setup-admin.ts) stores the password hash and refuses to overwrite an existing administrator. Existing installations skip initialization. Start locally with:

```bash
npm run admin:check
npm run dev
```

Open `http://localhost:3000` or `/admin`. Windows PowerShell users can substitute `npm.cmd` for `npm`.

Before pushing, run `npm run lint`, `npm run typecheck`, and `npm run build`. Once the test files are restored, run `npm test` and `npm run test:e2e`; the browser configuration uses a production build without database credentials.

For Vercel, use Node.js 24.x, install `npm ci`, build `npm run build`, and configure server-only variables in the target environment. Production `APP_ORIGIN` must match the HTTPS domain exactly, without a trailing slash; redeploy after changing variables. Apply migrations explicitly outside builds. [.env template](.env.example) · [Origin enforcement](src/server/env.ts) · [Migration runner](scripts/migrate.ts)
