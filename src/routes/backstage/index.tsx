// Backstage: every show with its vote counts, and the most-suggested songs overall.
import { createFileRoute, Link } from '@tanstack/react-router';
import { cn } from 'cn';

import { BackstagePage, noindex, PANEL, StateBadge } from '@/components/Backstage';
import { formatWhen, localToDate } from '@/lib/vote';
import { backstageShowsFn } from '@/server/vote.functions';

export const Route = createFileRoute('/backstage/')({
  loader: () => backstageShowsFn(),
  head: () => noindex,
  component: Shows,
});

type Row = Awaited<ReturnType<typeof backstageShowsFn>>['upcoming'][number];

function Shows() {
  const { upcoming, past, requested } = Route.useLoaderData();
  return (
    <BackstagePage title="Backstage">
      <h2 className="mb-3 font-display text-2xl">Coming up</h2>
      {upcoming.length ? <ShowList rows={upcoming} /> : <p className="mb-8">No upcoming shows on Bandsintown.</p>}

      <h2 className="mt-10 mb-3 font-display text-2xl">Most suggested, all shows</h2>
      {requested.length ? (
        <ol className={cn(PANEL, 'grid gap-1')}>
          {requested.map((r, i) => (
            <li key={r.text} className="flex justify-between gap-4">
              <span>
                {i + 1}. {r.text}
              </span>
              <span className="text-muted-foreground">
                {r.n}× {r.shows > 1 && `at ${r.shows} shows`}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p>No suggestions yet.</p>
      )}

      {past.length > 0 && (
        <>
          <h2 className="mt-10 mb-3 font-display text-2xl">Past shows</h2>
          <ShowList rows={past} />
        </>
      )}
    </BackstagePage>
  );
}

function ShowList({ rows }: { rows: Row[] }) {
  return (
    <ul className="grid gap-3">
      {rows.map((s) => (
        <li key={s.id}>
          <Link to="/backstage/$eventId" params={{ eventId: s.id }} className={cn(PANEL, 'block hover:bg-muted')}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-display text-xl">{s.venue}</span>
              <StateBadge state={s.state} />
            </div>
            <div className="text-sm">
              {formatWhen(localToDate(s.startsAt))} • {s.city}
            </div>
            <div className="mt-2 text-sm text-muted-foreground">
              {s.visits} scans • {s.votes} votes • {s.suggestions} suggestions
              {!s.picked && s.state === 'early' && ' • songs not picked yet'}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
