// Every public page. Add new pages here; /app, /vote and /backstage stay out (they're noindex).
import { createFileRoute } from '@tanstack/react-router';

import { absoluteUrl } from '@/lib/head';

const pages = ['/', '/book'];

const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((path) => `  <url><loc>${absoluteUrl(path)}</loc></url>`).join('\n')}
</urlset>
`;

export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: () =>
        new Response(body, {
          headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=86400' },
        }),
    },
  },
});
