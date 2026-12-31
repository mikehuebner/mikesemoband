import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'mikesemoband',
    compatibilityDate: '2026-12-12',
    compatibilityFlags: ['nodejs_compat'],
    entrypoint: '@tanstack/react-start/server-entry',
    observability: { enabled: true },
    // www and new (the old preview host) redirect to the apex with a zone Redirect Rule.
    domains: ['mikesemoband.com', 'www.mikesemoband.com', 'new.mikesemoband.com'],
    env: {
      // Booking form (src/server/contact.ts). Locally these come from .dev.vars.
      // Every message is saved here before the emails go out. Schema: migrations/.
      DB: bindings.d1({ name: 'mikesemoband-messages', id: '483721aa-d79e-4d4f-a894-e2a2bb61ffd7' }),
      // Show-night vote: songs, shows and setlists, votes, suggestions, visits. Kept apart from
      // booking messages. Schema: migrations-shows/.
      SHOWS_DB: bindings.d1({ name: 'mikesemoband-shows', id: '3c990cdb-96dd-40d1-a8f7-cf7d43706da2' }),
      // 5 messages per visitor per minute. The namespace is any integer unique in the account.
      CONTACT_LIMITER: bindings.rateLimit({ namespace: '1002', simple: { limit: 5, period: 60 } }),
      EMAIL: bindings.sendEmail(),
      // Sender address; its domain must be onboarded to Cloudflare Email Service.
      CONTACT_FROM: bindings.text('booking@mikesemoband.com'),
      // Public, but served by GET /api/contact so dev and prod keys stay out of the build.
      TURNSTILE_SITE_KEY: bindings.secret(),
      TURNSTILE_SECRET_KEY: bindings.secret(),
      // The band's inbox, and the Linear intake address (anyone with it can file issues).
      CONTACT_TO: bindings.secret(),
      LINEAR_INTAKE: bindings.secret(),
      // Band and member photos (src/server/photos.ts). Images are resized on the way out by
      // Cloudflare Images: free up to 5,000 different sizes a month, never billed on the Free plan.
      PHOTOS: bindings.r2({ name: 'mikesemoband-photos' }),
      IMAGES: bindings.images(),
      // The Android app and both apps' version numbers, for /app (src/server/app-versions.functions.ts).
      APPS: bindings.r2({ name: 'mikesemoband-apps' }),
      // Show-night vote (src/server/vote.ts): the band's shows come from Bandsintown.
      BANDSINTOWN_API_KEY: bindings.secret(),
      // /backstage sits behind Cloudflare Access. Team domain (e.g. "band.cloudflareaccess.com")
      // and the Access application's audience tag. Unset in production = backstage stays locked.
      ACCESS_TEAM_DOMAIN: bindings.secret(),
      ACCESS_AUD: bindings.secret(),
    },
  },
});
