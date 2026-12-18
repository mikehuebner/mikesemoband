import geistFont from '@fontsource-variable/geist/files/geist-latin-wght-normal.woff2?url';
import markerFont from '@fontsource/permanent-marker/files/permanent-marker-latin-400-normal.woff2?url';
import { TanStackDevtools } from '@tanstack/react-devtools';
import { HeadContent, Link, Scripts, createRootRoute } from '@tanstack/react-router';
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools';
import { cn } from 'cn';

import { DoodleBoil } from '@/components/Scrapbook';
import { SectionHeading } from '@/components/SectionHeading';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { buttonVariants } from '@/components/ui/button';
import { VoteDevtools } from '@/components/VoteDevtools';
import { VoteSticker } from '@/components/VoteSticker';
import { absoluteUrl } from '@/lib/head';
import { site } from '@/lib/site';
import { jsonLd, musicGroup } from '@/lib/structured-data';
import { themeScript } from '@/lib/theme';
import { siteStatusFn } from '@/server/vote.functions';

import appCss from '../styles.css?url';

const ogImageAlt = `${site.name}: a hand-drawn yellow lemon with the band name in black marker, on lined notebook paper with pen-drawn stars and hearts, above a highlighted tagline reading "Seattle's emo & pop-punk tribute band"`;

export const Route = createRootRoute({
  // Whether a show's vote is open, so the header and the vote sticker only point there while it
  // is, and whether a band member is signed in, so the header can link back to backstage.
  // Checked at most once a minute while browsing. It runs on every page, so if a check fails
  // the site still loads, just without those links.
  loader: () =>
    siteStatusFn().catch((error: unknown) => {
      console.error('site status check failed', error);
      return { vote: null, band: false };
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
      { property: 'og:locale', content: 'en_US' },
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
      // Fetch the Latin fonts alongside the stylesheet instead of after it parses, so the text
      // paints in them first time rather than swapping in from the fallback.
      { rel: 'preload', href: geistFont, as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' },
      { rel: 'preload', href: markerFont, as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' },
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
    ],
    scripts: [jsonLd(musicGroup)],
  }),
  shellComponent: RootDocument,
  notFoundComponent: NotFound,
});

// Any unknown URL, including old links from the Bandzoogle site. The server sends a 404 status
// with it, so search engines drop the URL.
function NotFound() {
  return (
    <main className="flex-1 paper">
      <div className="mx-auto max-w-xl px-4 py-12">
        <SectionHeading as="h1">Page not found</SectionHeading>
        <p className="mb-6 text-lg">This page left without saying goodbye. It&apos;s not you, it&apos;s the link.</p>
        <div className="flex flex-wrap gap-4">
          <Link to="/" hash="shows" className={cn(buttonVariants({ size: 'lg' }), '-rotate-1')}>
            See upcoming shows
          </Link>
          <Link to="/book" className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'rotate-1')}>
            Book us
          </Link>
        </div>
      </div>
    </main>
  );
}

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
        <DoodleBoil />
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
