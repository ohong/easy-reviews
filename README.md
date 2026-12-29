# Easy Reviews

[Open Easy Reviews](https://easy-reviews.ohong.workers.dev/)

Easy Reviews turns a few answers about a visit into a Google review you can edit and post yourself.

1. Enter a business name or paste a Google Maps place link on the home page. Customers with a business QR code can start at the rating.
2. Rate your visit. Choose up to three details and add an optional note. With Google Places and Anthropic configured, verified listings can also use a tailored interview.
3. Edit your draft, rephrase it, or change your answers. Copy it into Google and set your stars. When the business came from a name alone, select its listing in Maps first.

Try the practice flow at `/review/example`. It has no posting link. Business owners can create a shareable link and print or download a QR code at `/for-business`.

On the public Cloudflare site, type three characters to see Google Maps matches. Select a branch by address or use the typed name to continue manually. A separate Worker handles autocomplete for reviews and business QR codes. Drafts stay in your browser until you leave. Tailored AI interviews and saved history require the separate server deployment.

## Why it isn't fake-review spam

This is **writing assistance, not fabrication** — and that distinction is the product's reason to exist:

- **Grounded** — the review contains only facts you supplied plus the business name and category. No invented dishes, prices, or events.
- **Faithful** — tone always matches the rating you gave. Honest negative and mixed reviews are first-class; this is not a 5★ farm.
- **Human-in-the-loop** — every review is editable, and *you* post it manually through your own Google account. No autoposting, ever.

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, React 19), TypeScript strict |
| Database | SQLite via Drizzle ORM (`better-sqlite3`) |
| Auth | Better Auth (Google OAuth), anonymous-first |
| UI | Tailwind CSS v4 + shadcn/ui |
| Reviews & questions | Anthropic Claude (Messages API) |
| Business data | Google Places API (New) — resolution, details, autocomplete |
| QR codes | `qrcode` |
| Runtime / tooling | Bun |
| Deploy | [Cloudflare Workers Static Assets](DEPLOY.md) for the public site. Next.js and SQLite for the server edition. |

Server Components handle reads, Server Actions handle writes, and all secrets + DB access live in a `server-only` data layer (`lib/`). Every input is validated with Zod.

## Development

```bash
bun install                              # install deps
bun run db:generate && bun run db:migrate   # apply Drizzle migrations
bun dev                                  # run dev server at http://localhost:3000
bun run build && bun run start           # run the standalone production build locally

bun test                                 # run the test suite
bun run typecheck                        # tsc --noEmit
bun run lint                             # eslint
```

Set `HOSTNAME` and `PORT` to change where the local production server listens. Relative SQLite paths still resolve from the project root.

### Launch checks

`bun run test:e2e` builds the standalone app and runs the pasted-link, QR entry, and business QR journeys in Chromium at 375px. The checks use a temporary SQLite file, local Google Places and Anthropic responses, and an intercepted Google handoff. They need no provider credentials and leave your clipboard alone.

Use Node 22.18+ and an existing Playwright Core installation with matching Chromium and QR support in `BarcodeDetector` (tested on macOS). If Bun cannot resolve `playwright-core`, point it to the installed module.

```bash
PLAYWRIGHT_MODULE=/path/to/playwright-core/index.mjs bun run test:e2e
```

The browser checks are opt-in. A separately scheduled `bun run smoke:ai` would use live credentials and incur provider charges. Leave it disabled unless a budget and schedule are approved.

### Environment

Create a `.env` file. The quick interview works without keys. It assembles a draft in the browser from the rating, selected details, and note. Only the provider-backed flow saves drafts in SQLite.

| Variable | Purpose |
| --- | --- |
| `ANTHROPIC_API_KEY` | Optional tailored interviews and review writing for verified listings |
| `ANTHROPIC_MODEL` | Defaults to `claude-opus-4-8` |
| `GOOGLE_API_KEY` | Optional Places API (New) for autocomplete, listing details, and direct review links |
| `DATABASE_URL` | Defaults to `file:./data/app.db` |
| `NEXT_PUBLIC_APP_URL` | Server metadata origin. QR codes and customer links always use https://easy-reviews.ohong.workers.dev |
| `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional — enables Google login + saved history |

## Project layout

```
app/            Routes: landing, /start, /review, /for-business, /health
  _components/  Page-level UI
components/     Shared shadcn/ui components
lib/            server-only data layer — ai/, db/, services/, places, resolve, env
drizzle/        Migrations
docs/           spec.md (product spec) + design.md (design system)
```

## Scope

MVP is **Google only, web only**: no required accounts, no voice, no photos, no business dashboards, no monetization. It's architected to extend to other platforms (Airbnb, ClassPass) and a voice interview later. See [`docs/spec.md`](docs/spec.md) for the full product spec and [`MVP_GUIDELINES.md`](MVP_GUIDELINES.md) for the build rulebook.
