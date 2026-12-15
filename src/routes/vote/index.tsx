// The printed QR code points here (/vote?from=qr). Sends the fan to today's show, else the next one.
import { createFileRoute, Link, redirect } from '@tanstack/react-router';

import { SectionHeading } from '@/components/SectionHeading';
import { buttonVariants } from '@/components/ui/button';
import { site } from '@/lib/site';
import { pickShowFn } from '@/server/vote.functions';

export const Route = createFileRoute('/vote/')({
  validateSearch: (s: Record<string, unknown>): { from?: string } =>
    typeof s.from === 'string' ? { from: s.from.slice(0, 32) } : {},
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => {
    const eventId = await pickShowFn();
    if (eventId) throw redirect({ to: '/vote/$eventId', params: { eventId }, search: deps, replace: true });
  },
  head: () => ({ meta: [{ title: `Vote • ${site.name}` }, { name: 'robots', content: 'noindex' }] }),
  component: NoShow,
});

function NoShow() {
  return (
    <main className="flex-1 paper">
      <div className="mx-auto max-w-xl px-4 py-12">
        <SectionHeading as="h1">No show right now</SectionHeading>
        <p className="mb-6 text-lg">There’s nothing to vote on yet. Come back on show night!</p>
        <Link to="/" className={buttonVariants({ size: 'lg' })}>
          See upcoming shows
        </Link>
      </div>
    </main>
  );
}
