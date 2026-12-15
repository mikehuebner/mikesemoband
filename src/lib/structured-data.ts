// schema.org JSON-LD for search engines, on every page (root route).
// No MusicEvent markup for shows: Google only shows events from a page about that one event,
// and Bandsintown's event pages already carry it.
import { site } from './site.ts';

// A <script type="application/ld+json"> tag for the page head. "<" is escaped so text in the
// data can never close the tag early.
export const jsonLd = (data: unknown) => ({
  type: 'application/ld+json',
  children: JSON.stringify(data).replaceAll('<', '\\u003c'),
});

export const musicGroup = {
  '@context': 'https://schema.org',
  '@type': 'MusicGroup',
  name: site.name,
  url: site.url,
  description: site.description,
  image: `${site.url}/og.png`,
  email: site.bookingEmail,
  genre: ['Emo', 'Pop punk'],
  foundingLocation: { '@type': 'Place', name: site.city },
  sameAs: Object.values(site.socials),
};
