# mikesemoband.com

The website for Mike's Emo Band: a home page, a booking form at `/book`, and the `/api/contact` endpoint behind it. Built with TanStack Start (React, Vite, Tailwind, shadcn/ui) and deployed as a Cloudflare Worker.

## Run it

```bash
pnpm install
pnpm dev        # http://localhost:3000
```

`.dev.vars` holds Cloudflare's Turnstile test keys and dummy addresses for local work. Locally the email binding only logs each message.

| Command          | What it does                                                                      |
| ---------------- | --------------------------------------------------------------------------------- |
| `pnpm typecheck` | Regenerates the Worker binding types from `cloudflare.config.ts`, then runs `tsc` |
| `pnpm test`      | Runs the booking-rule tests (`src/**/*.test.ts`) with Node's built-in test runner |
| `pnpm lint`      | Lints with oxlint (`pnpm lint:fix` fixes what it can)                             |
| `pnpm format`    | Formats with oxfmt (`pnpm format:check` only checks)                              |
| `pnpm build`     | Production build                                                                  |

## Where things live

- `src/lib/site.ts`: band name, email, social links, the covered bands and members. Most content edits happen here.
- `src/routes/`: pages (`index.tsx`, `book.tsx`) and the API route (`api/contact.ts`).
- `src/lib/contact.ts`: the booking rules, shared by the form and the server.
- `src/styles.css`: the notebook look, the light and dark palettes, and the Bandsintown widget styles.
- `scripts/animate-logo.py`: builds `src/assets/logo-animated.svg` from `logo.svg`.

## Booking form

`/book` posts to `/api/contact` (`src/server/contact.ts`). Each message is saved to D1, then emailed to the band's inbox and to a Linear intake address. If no email goes out, the visitor is asked to email the band directly.

Before the first deploy:

1. Create the D1 database `mikesemoband-messages`. Put its ID in `cloudflare.config.ts`, then run `pnpm exec cf d1 migrations apply <database-id>`.
2. Create a Turnstile widget for the site's hostname.
3. Onboard the sender domain in `CONTACT_FROM` (`cloudflare.config.ts`) to Cloudflare Email Service.
4. Set these secrets: `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, `CONTACT_TO` (the band's inbox) and `LINEAR_INTAKE` (the team's Linear intake email address).

## Deploys

Every push to `main` runs lint, typecheck and tests, then deploys to new.mikesemoband.com (`.github/workflows/deploy.yml`). You can also redeploy by hand from the Actions tab. Worker secrets are set once and survive deploys.
