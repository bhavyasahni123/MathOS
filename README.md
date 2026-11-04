# MATH/OS

**Learn to understand.**

MATH/OS is an independent technical knowledge archive for mathematics, programming and systems, electronics, and artificial intelligence. It pairs a public reading experience with a private, single-author content management system for writing, organizing, and publishing technical notes.

Its visual identity combines grid backgrounds, strong typography, cream and charcoal surfaces, and restrained acid-green accents.

## Features

### Public knowledge archive

- Hierarchical navigation: **Subjects → Chapters → Pages**.
- Database-backed library and reader that show published content only.
- Rich technical articles with code highlighting, LaTeX equations, Mermaid diagrams, tables, and images.
- Stable page-ID links and redirects when hierarchical URLs change.
- Responsive layouts for desktop, tablet, and mobile.

### Private author workspace

- Dashboard with content statistics, recent edits, and quick creation actions.
- Hierarchical explorer with creation, renaming, ordering, moves, and recycling.
- Block editor with formatted text, code, equations, diagrams, and internal links.
- Private autosave with version-conflict detection, save status, and navigation guards.
- Authenticated previews and explicit publish, update, and unpublish actions.
- Cloudinary image library with upload progress and reference-aware deletion.
- Recycle bin with restoration and confirmed permanent deletion.
- Settings that report configuration status without displaying secrets.

### Authentication and publishing

The site has one administrator and no public registration. Passwords are hashed with Argon2id; sessions and login rate limits persist in PostgreSQL. Administrative mutations require server-side authorization and CSRF checks. Production sessions use Secure, HttpOnly cookies.

Private drafts are separate from published snapshots. Autosaving does not update the public article; publishing creates a snapshot transactionally. Uploaded media is delivered through an authorization gate rather than exposing private draft assets directly.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Application | Next.js 16 App Router, React 19, TypeScript |
| Styling | Tailwind CSS 4, scoped CSS, Lucide icons |
| Editor | BlockNote, Mantine |
| Technical rendering | KaTeX, Mermaid, Highlight.js, DOMPurify |
| Database | Neon PostgreSQL, Drizzle ORM, node-postgres |
| Validation | Zod |
| Authentication | Argon2id, server-managed database sessions |
| Media | Cloudinary |
| Quality tooling | ESLint, TypeScript, Vitest, Playwright |
| Deployment target | Vercel, Node.js 24.x |

## Hierarchy migration

The active hierarchy is **Subject → Chapter → Page**. Migration `drizzle/0003_flatten_topic_level.sql` moves existing pages directly under chapters while preserving stable page IDs, drafts, publication snapshots, media references, internal links, and administrator credentials. Duplicate sibling slugs receive deterministic ID-based suffixes. Old page URLs redirect to their new addresses; old topic indexes redirect to chapters unless that address is now a canonical page.

Pages hidden under deleted topics remain hidden and receive restorable page recycle entries. Old topic rows and optional page backlinks are retained as migration history, without appearing in admin or public navigation or being required for new content.

For another installation, stop old application instances, create a database backup, review and test the migration on a data-copy branch, then run `npm.cmd run db:migrate` explicitly and deploy/restart the matching application code. Do not reset the database or automatically migrate on every Vercel build. Rollback requires the pre-migration database backup together with the matching old application version.

Verification: `npm.cmd test` covers migration preservation, slug collisions, redirects, deletion state, direct chapter/page operations and purging. `npm.cmd run test:cms` exercises admin creation, private previews, publication and public reading using an isolated environment. `scripts/check-hierarchy.ts` captures/verifies integrity fingerprints without printing documents or credentials. `node scripts/hierarchy-branch.mjs` creates a temporary data-copy test branch; `--cleanup` removes it; `--backup` creates a separate seven-day backup. Never run the synthetic seeder against a production or data-copy branch.


