// Cloudflare's managed robots.txt adds its content-signal comments above this.
// /vote pages stay crawlable on purpose: they carry noindex, and a blocked page's noindex
// is never seen. /backstage is left out entirely: naming it here would advertise it, and a
// blocked URL can still be listed in search. Crawlers that try it get redirected to the
// Cloudflare Access login, which is noindex, so it never gets indexed.
import { createFileRoute } from '@tanstack/react-router';

import { absoluteUrl } from '@/lib/head';

const body = `User-agent: *
Disallow: /api/
Disallow: /_serverFn/

Sitemap: ${absoluteUrl('/sitemap.xml')}
`;

export const Route = createFileRoute('/robots.txt')({
  server: {
    handlers: {
      GET: () =>
        new Response(body, {
          headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' },
        }),
    },
  },
});
