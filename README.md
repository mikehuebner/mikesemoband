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

## Photos and members

The pile of photos at the top of the home page and the member list are edited at `/backstage/photos` and `/backstage/members` (band only). Changes show on the next page load; there's no build or deploy. Photos are shrunk to a JPEG on the phone before upload, stored in R2 under a random ID, and resized by Cloudflare Images at `/img/<id>?w=400|800|1200`. The free Images plan covers 5,000 sizes a month and never bills; past that, the original is sent instead. Removed photos wait in the trash for 30 days.

Each photo also gets a tiny placeholder at upload, saved in D1 and sent inside the page, so a blurred version shows straight away and the photo fades in over it. It costs one more Images size per photo, once. Apply `migrations/0005_photo_placeholders.sql` before publishing the release with this code, or the home page shows no photos or members. Photos from before it get their placeholders, ten at a time, whenever someone opens the Photos tab in Backstage.

Before the first deploy:

1. Create the R2 bucket `mikesemoband-photos`.
2. Apply `migrations/0003_photos.sql` with the same `cf d1 migrations apply` command as above, before publishing the release with this code. Deploys don't run migrations, and until then the home page shows no photos or members. The migration adds the current members, so they show straight away.
3. Protect `/backstage` with a Cloudflare Access application, and set `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD`. Without them, Backstage stays locked.

To try it locally, run `pnpm exec cf d1 migrations apply <database-id> --local`. Backstage is open in `pnpm dev`, and local R2 and Images work without an account.

## Videos

The YouTube videos next to the shows on the home page are edited at `/backstage/videos`: paste a link, add a caption, reorder or remove. Only the video ID and caption are saved, in the messages database. The home page shows each video's thumbnail and loads YouTube's player only when someone presses play, so videos don't slow the page. With no videos it shows two placeholders.

Apply `migrations/0006_videos.sql` with the same `cf d1 migrations apply` command as above before publishing the release with this code. Until then the home page shows the placeholders and the Videos tab fails to load.

## The band's app

`/app` is where the band gets Mixery Business: a public TestFlight link for iPhone and a download for Android. The page is noindex and nothing links to it, but anyone with the address can open it. The Android file lives in the R2 bucket `mikesemoband-apps`, which is public at `apps.mikesemoband.com`. The mixery-business repo's release workflow replaces it with each new Android build.

## Show-night vote

Songs, shows and their setlists, votes, suggestions and visits live in their own D1 database, `mikesemoband-shows` (`SHOWS_DB` in `cloudflare.config.ts`), apart from booking messages. To set it up, create the database, put its ID in `cloudflare.config.ts`, then run `pnpm exec cf d1 migrations apply <shows-database-id> --dir migrations-shows` (add `--local` for `pnpm dev`). Without `--dir` the command applies the messages migrations instead. `migrations/0002_vote.sql` and `0004_songs.sql` are from before the move and stay so the messages database's migration history still matches.

Voting is switched on per show, on its Fan vote tab in backstage, and is off for new shows. Apply `migrations-shows/0003_vote_on.sql` with the command above before publishing the release with this code. Until then no show can open a vote and the vote check behind the site's Vote links fails.

Voting opens two hours before the show and closes an hour after it starts. Both times can be changed per show on the same tab. Apply `migrations-shows/0004_opens_before.sql` the same way before publishing the release with this code, or the vote check fails again.

### The app

The Mixery Business app reads and changes the same shows, sets, votes and songs through `POST /backstage/sync` (`src/server/app-sync.ts`). It signs in with Managed OAuth on the `/backstage` Access application: its two redirect URIs, `mixerybusiness://backstage/signed-in` and `mixerybusiness-dev://backstage/signed-in`, are allowed there, and a sign-in lasts 30 days. The Access policy decides who gets in, same as on the website.

## Deploys

Publishing a release on GitHub deploys it to mikesemoband.com. Pushing to `main` doesn't.

1. Every push to `main` runs typecheck, lint and tests, then creates or refreshes one draft release with the changes since the last published one (`.github/workflows/release-draft.yml`). If a check fails, the draft stays on the last commit that passed.
2. Apply any new migrations. Deploys don't run them.
3. Press Publish on the draft. That tags its commit, and `.github/workflows/deploy.yml` checks, builds and deploys exactly that commit.

A release is named by the Seattle date its draft was last refreshed, normally the day its newest change reached `main`, with `.2`, `.3` and so on for more releases that day. To give a waiting draft today's date, run Release draft from the Actions tab. Each refresh rewrites the draft's notes, so edit them just before publishing.

To redeploy, run Deploy from the Actions tab with the version of a published release, or leave it empty for the latest. It never ships unreleased changes. Worker secrets are set once and survive deploys.

Keep the Worker disconnected from this repo on Cloudflare (Settings > Builds). While connected, Cloudflare deploys every push to `main` itself, whatever these workflows do.
