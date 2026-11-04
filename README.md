# MATH/OS

A single-author technical publishing system: a public knowledge library and a private CMS for mathematics, programming, electronics, and AI notes.

**[Live demo](https://math-os-topaz.vercel.app/)** · [Application routes](src/app) · [Server implementation](src/server)

**Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, BlockNote, Neon PostgreSQL, Drizzle, and Cloudinary. [Dependencies and scripts](package.json)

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

| Area | Implementation and consequence |
| --- | --- |
| **Technical editing** | [BlockNote integration](src/components/admin/BlockEditor.tsx) defines math, Mermaid, asset, and stable-ID note-link blocks alongside standard text/table/code blocks. A [legacy-document adapter](src/lib/editor-adapter.ts) supports existing documents; [Zod validation](src/lib/editor-validation.ts) constrains structure and URLs. BlockNote supplies editing primitives; the application owns serialization, saving, and publishing. |
| **Rendering** | [KaTeX and Mermaid rendering](src/components/reader/TechnicalBlocks.tsx) disables KaTeX trust, uses Mermaid strict mode, and sanitizes SVG with DOMPurify. [Code highlighting](src/components/reader/CodeBlock.tsx) displays examples without execution. |
| **Data model** | The [Drizzle schema](src/server/db/schema.ts) combines UUIDs, foreign keys, partial unique slug indexes, ordering, and JSONB documents. [Versioned SQL migrations](drizzle) make schema changes explicit. Content writes acquire a shared CMS row lock: straightforward consistency for one author, with limited write concurrency. [Transaction wrapper](src/server/content/admin.ts) |
| **Identity and routing** | [Stable `/notes/[id]` resolution](src/app/notes/%5Bid%5D/page.tsx) separates page identity from location. [Rename/move operations](src/server/content/admin.ts) maintain redirects; the [public resolver](src/server/content/public.ts) follows them with bounded traversal. [Migration metadata](src/server/db/schema.ts) retains optional legacy-topic backlinks; topics are no longer required or displayed. |
| **Authentication** | [Argon2id hashing and token primitives](src/server/auth/crypto.ts), [database sessions and rate limits](src/server/auth/service.ts), and [Origin/CSRF enforcement](src/server/http.ts) protect a single administrator. Sessions have 12-hour absolute and 60-minute idle expiry. The [login route](src/app/api/admin/auth/login/route.ts) sets HttpOnly, SameSite Strict cookies and Secure cookies under HTTPS. Persistent checks cost database round trips; [request-scoped memoization](src/server/auth/page-guard.ts) avoids duplicate page/layout checks without sharing authentication across requests. |
| **Media controls** | The [media service](src/server/media.ts) checks PNG/JPEG/WebP signatures, enforces a 3 MiB limit, uploads as Cloudinary `authenticated` assets, and blocks deletion while drafts or snapshots reference them. The [delivery endpoint](src/app/api/media/%5Bid%5D/route.ts) proxies signed provider URLs only for an administrator or a current published reference. Private, no-store delivery favors access control over CDN caching; historical references can retain otherwise unused images. |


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

For Vercel, use Node.js 24.x, install `npm ci`, build `npm run build`, and configure server-only variables in the target environment. Production `APP_ORIGIN` must match the HTTPS domain exactly, without a trailing slash; redeploy after changing variables. Apply migrations explicitly outside builds. [.env template](.env.example) · [Origin enforcement](src/server/env.ts) · [Migration runner](scripts/migrate.ts)



