import { site } from '@/lib/site';

// Absolute URL on the live site. Link previews (og:*, twitter:*) and canonical need these.
export const absoluteUrl = (path: string) => new URL(path, site.url).href;

// Per-page <title>, description, canonical and link-preview tags. The root route sets the
// shared ones (og:image, site name, card type); a page's tags win over the root's.
export function pageHead({ path, title, description }: { path: string; title: string; description: string }) {
  const url = absoluteUrl(path);
  return {
    meta: [
      { title: `${title} • Seattle emo & pop-punk tribute band` },
      { name: 'description', content: description },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:url', content: url },
    ],
    links: [{ rel: 'canonical', href: url }],
  };
}
