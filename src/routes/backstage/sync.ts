// The band's app talks to this. It's under /backstage so Cloudflare Access guards it: the app signs in with
// Access's managed OAuth, and Access turns the app's token into the signed one band() checks.
import { createFileRoute } from '@tanstack/react-router';

import { appChanges, syncApp } from '@/server/app-sync';
import { band, sameOrigin } from '@/server/guard';

export const Route = createFileRoute('/backstage/sync')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          sameOrigin();
          await band();
        } catch (error) {
          console.error('app sync refused', error);
          return Response.json({ error: 'Backstage is locked.' }, { status: 403 });
        }
        const changes = appChanges.safeParse(await request.json().catch(() => null));
        if (!changes.success) return Response.json({ error: 'Malformed request.' }, { status: 400 });
        return Response.json(await syncApp(changes.data, new Date()), { headers: { 'Cache-Control': 'no-store' } });
      },
      ANY: () => new Response(null, { status: 405, headers: { Allow: 'POST' } }),
    },
  },
});
