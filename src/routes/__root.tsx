import { TanStackDevtools } from '@tanstack/react-devtools';
import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router';
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools';

import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { VoteDevtools } from '@/components/VoteDevtools';
import { VoteSticker } from '@/components/VoteSticker';
import { absoluteUrl } from '@/lib/head';
import { site } from '@/lib/site';
import { themeScript } from '@/lib/theme';
import { openVoteFn } from '@/server/vote.functions';

import appCss from '../styles.css?url';

const ogImageAlt = `${site.name}: a hand-drawn yellow lemon with the band name in black marker, on lined notebook paper with pen-drawn stars and hearts, above a highlighted tagline reading "Seattle's emo & pop-punk tribute band"`;

const musicGroup = {
  '@context': 'https://schema.org',
  '@type': 'MusicGroup',
  name: site.name,
  url: site.url,
  description: site.description,
  genre: ['Emo', 'Pop punk'],
  foundingLocation: { '@type': 'Place', name: site.city },
  sameAs: Object.values(site.socials),
};

export const Route = createRootRoute({
  // Whether a show's vote is open, so the header and the vote sticker only point there while it
  // is. Checked at most once a minute while browsing. It runs on every page, so if the check
  // fails the site still loads, just without the vote links.
  loader: () =>
    openVoteFn().catch((error: unknown) => {
      console.error('vote check failed', error);
      return null;
    }),
  staleTime: 60_000,
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      // Fallbacks for pages without their own (pageHead in each route sets these plus og:url).
      { title: `${site.name} • Seattle emo & pop-punk tribute band` },
      { name: 'description', content: site.description },
      { property: 'og:title', content: site.name },
      { property: 'og:description', content: site.description },
      // Link-preview card, shared by every page. public/og.png: 1200x630, logo kept central
      // because iMessage, WhatsApp and Discord crop differently.
      { property: 'og:site_name', content: site.name },
      { property: 'og:type', content: 'website' },
      { property: 'og:image', content: absoluteUrl('/og.png') },
      { property: 'og:image:type', content: 'image/png' },
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
      { property: 'og:image:alt', content: ogImageAlt },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:image:alt', content: ogImageAlt },
      { name: 'color-scheme', content: 'light dark' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
    ],
    scripts: [{ type: 'application/ld+json', children: JSON.stringify(musicGroup) }],
  }),
  shellComponent: RootDocument,
});

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    // The theme script sets data-theme before React hydrates.
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
        {/* Sets the theme before first paint, and the theme-color metas. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-svh flex-col">
        <SiteHeader />
        <div className="flex flex-1 flex-col">{children}</div>
        <SiteFooter />
        <VoteSticker />
        <TanStackDevtools
          config={{ position: 'bottom-right' }}
          plugins={[
            {
              name: 'Tanstack Router',
              render: <TanStackRouterDevtoolsPanel />,
            },
            { name: 'Vote', render: <VoteDevtools /> },
          ]}
        />
        <Scripts />
      </body>
    </html>
  );
}
