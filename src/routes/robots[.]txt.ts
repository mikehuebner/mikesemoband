// Cloudflare's managed robots.txt adds its content-signal comments above this.
// /vote pages stay crawlable on purpose: they carry noindex, and a blocked page's noindex
// is never seen. /backstage is behind Cloudflare Access and noindex as well.
import { createFileRoute } from '@tanstack/react-router';

import { absoluteUrl } from '@/lib/head';

const body = `User-agent: *
Disallow: /backstage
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
