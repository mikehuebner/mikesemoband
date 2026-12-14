// Backstage → Fans: what fans did across every show. Each show's own numbers are on its page.
import { createFileRoute, Link } from '@tanstack/react-router';
import { cn } from 'cn';

import { BackstagePage, noindex, PANEL, Stat } from '@/components/Backstage';
import { formatWhen, localToDate } from '@/lib/vote';
import { fanStatsFn } from '@/server/vote.functions';

export const Route = createFileRoute('/backstage/fans')({
  loader: () => fanStatsFn(),
  head: () => noindex,
  component: Fans,
});

function Fans() {
  const { totals, winners, requested } = Route.useLoaderData();
  return (
    <BackstagePage tab="fans">
      <section className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="phones scanned" value={totals.visits} />
        <Stat label="votes" value={totals.votes} />
        <Stat label="suggestions" value={totals.suggestions} />
      </section>

      <section className="mb-8">
        <h2 className="mb-3 font-display text-2xl">Fan picks</h2>
        {winners.length ? (
          <ul className={cn(PANEL, 'grid gap-2')}>
            {winners.map((w) => (
              <li key={w.showId}>
                <Link
                  to="/backstage/$eventId"
                  params={{ eventId: w.showId }}
                  className="flex justify-between gap-4 hover:underline"
                >
                  <span>
                    <span className="font-display text-lg">{w.titles.join(' / ')}</span>
                    <span className="block text-sm text-muted-foreground">
                      {w.venue} • {formatWhen(localToDate(w.startsAt))}
                    </span>
                  </span>
                  <span className="shrink-0 text-muted-foreground">
                    {w.votes} {w.votes === 1 ? 'vote' : 'votes'}
                    {w.titles.length > 1 && ' each'}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p>No votes yet.</p>
        )}
      </section>

      <section className="mb-8">
        <h2 className="mb-3 font-display text-2xl">Most asked for</h2>
        {requested.length ? (
          <ol className={cn(PANEL, 'grid gap-1')}>
            {requested.map((r, i) => (
              <li key={r.text} className="flex justify-between gap-4">
                <span>
                  {i + 1}. {r.text}
                </span>
                <span className="shrink-0 text-muted-foreground">
                  {r.n}× {r.shows > 1 && `at ${r.shows} shows`}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p>No suggestions yet.</p>
        )}
      </section>
    </BackstagePage>
  );
}
