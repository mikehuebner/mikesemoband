// One show, for the band: the setlist, then the fan vote (ballot, results, numbers, set time).
// Made for a phone. Nothing refreshes on its own; tap Refresh.
import { createFileRoute, Link, notFound, useRouter } from '@tanstack/react-router';
import { cn } from 'cn';
import { Check, X } from 'lucide-react';
import { useState } from 'react';

import { BackstagePage, noindex, PANEL, Stat, StateBadge } from '@/components/Backstage';
import { ErrorLine } from '@/components/ErrorLine';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FAN_PICK, formatWhen, localToDate, MAX_SONGS, randomPicks } from '@/lib/vote';
import type { ShowChange } from '@/server/vote';
import { backstageShowFn, changeShowFn } from '@/server/vote.functions';

export const Route = createFileRoute('/backstage/$eventId')({
  loader: async ({ params }) => {
    const show = await backstageShowFn({ data: { eventId: params.eventId } });
    if (!show) throw notFound();
    return show;
  },
  head: () => noindex,
  component: ShowDashboard,
});

type Data = NonNullable<Awaited<ReturnType<typeof backstageShowFn>>>;

// Sends one change, then reloads the page data.
function useChange(eventId: string) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const change = async (c: ShowChange) => {
    setBusy(true);
    setError('');
    const res = await changeShowFn({ data: { eventId, change: c } }).catch(() => ({
      ok: false as const,
      error: "Couldn't save. Try again.",
    }));
    // Stay busy until the page has the new data, so a quick second tap can't build on old data.
    // finally: if reloading fails, the buttons still come back.
    try {
      if (res.ok) await router.invalidate();
      else setError(res.error);
    } finally {
      setBusy(false);
    }
  };
  return { change, busy, error };
}

const IN_SETLIST = 'Already in the setlist';

// One list, top to bottom: what we're playing, then everything about the fan vote.
function ShowDashboard() {
  const data = Route.useLoaderData();
  const router = useRouter();
  const { show, state } = data;

  return (
    <BackstagePage tab="shows">
      <h2 className="font-display text-3xl">{show.venue}</h2>
      <div className="mb-8 flex flex-wrap items-center gap-3">
        <span>
          {formatWhen(localToDate(show.startsAt))} • {show.city}
        </span>
        <StateBadge state={state} />
        <Button size="sm" variant="outline" onClick={() => router.invalidate()}>
          Refresh
        </Button>
        <Link to="/vote/$eventId" params={{ eventId: show.id }} className="text-sm underline underline-offset-4">
          Fan page
        </Link>
      </div>

      <Setlist data={data} />
      <VoteWindow data={data} />
      {/* Once anyone votes, the ballot can't change, so the results take its place. */}
      {data.stats.votes ? (
        <section className="mb-8">
          <h2 className="mb-1 font-display text-2xl">Votes</h2>
          <p className="mb-3 text-sm">Fans have voted, so the ballot is locked.</p>
          <Results data={data} />
        </section>
      ) : (
        <SongPicker key={data.results.map((s) => s.id).join()} data={data} />
      )}
      <FanNumbers data={data} />
      <SetTime data={data} />
    </BackstagePage>
  );
}

function VoteWindow({ data }: { data: Data }) {
  const { change, busy, error } = useChange(data.show.id);
  const { state, closedByBand } = data;
  return (
    <section className="mb-8">
      <h2 className="mb-1 font-display text-2xl">Fan vote</h2>
      <p className="mb-3">
        Opens <strong>{formatWhen(new Date(data.opensAt))}</strong>, closes{' '}
        <strong>{formatWhen(new Date(data.closesAt))}</strong>
        {closedByBand && ' (you closed it early)'}.
      </p>
      {(state === 'open' || closedByBand) && state !== 'over' && (
        <>
          <Button
            size="lg"
            className="h-14 w-full text-xl"
            variant={closedByBand ? 'outline' : 'default'}
            disabled={busy}
            onClick={() => change({ kind: 'close', closed: !closedByBand })}
          >
            {closedByBand ? 'Reopen voting' : 'Close voting now'}
          </Button>
          <ErrorLine text={error} alert />
        </>
      )}
    </section>
  );
}

function FanNumbers({ data }: { data: Data }) {
  const { stats } = data;
  return (
    <>
      <section className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="phones scanned" value={stats.visits} />
        <Stat label="votes" value={stats.votes} />
        <Stat label="turnout" value={stats.visits ? `${Math.round((100 * stats.votes) / stats.visits)}%` : '–'} />
        <Stat label="suggestions" value={stats.suggestions} />
      </section>

      {stats.sources.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 font-display text-2xl">Where fans came from</h2>
          <ul className={cn(PANEL, 'grid gap-1')}>
            {stats.sources.map((s) => (
              <li key={s.source} className="flex justify-between">
                <span>{s.source === 'qr' ? 'QR code' : s.source}</span>
                <span className="text-muted-foreground">
                  {s.visits} scans, {s.votes} votes
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mb-8">
        <h2 className="mb-3 font-display text-2xl">Asked for tonight</h2>
        {data.suggestions.length ? (
          <ul className={cn(PANEL, 'grid gap-1')}>
            {data.suggestions.map((s) => (
              <li key={s.text} className="flex justify-between gap-4">
                <span>{s.text}</span>
                <span className="text-muted-foreground">{s.n}×</span>
              </li>
            ))}
          </ul>
        ) : (
          <p>None yet.</p>
        )}
      </section>
    </>
  );
}

function Results({ data }: { data: Data }) {
  const top = Math.max(0, ...data.results.map((s) => s.votes));
  return (
    <ol className="grid gap-2">
      {data.results.map((s) => {
        const share = data.stats.votes ? s.votes / data.stats.votes : 0;
        const winning = top > 0 && s.votes === top;
        return (
          <li key={s.id} className={cn(PANEL, 'relative overflow-hidden p-3', winning && 'on-highlighter')}>
            {!winning && (
              <span
                aria-hidden
                className="absolute inset-y-0 left-0 bg-highlighter/40"
                style={{ width: `${share * 100}%` }}
              />
            )}
            <span className="relative flex justify-between gap-4 font-display text-lg">
              <span>{s.title}</span>
              <span>
                {s.votes} <span className="text-sm">({Math.round(share * 100)}%)</span>
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

// The ballot, before anyone votes. Picked songs sit in their own list on top, with the open
// spots shown, so it's obvious what fans will see. Changes only count once saved.
function SongPicker({ data }: { data: Data }) {
  const { change, busy, error } = useChange(data.show.id);
  const saved = data.results.map((s) => s.id);
  const [chosen, setChosen] = useState(saved);
  // Ballot songs can have been hidden from the song list since, so look titles up in both.
  const titles = new Map([...data.songs, ...data.results].map((s) => [s.id, s.title]));
  const full = chosen.length >= MAX_SONGS;
  const dirty = chosen.join() !== saved.join();
  const inSet = new Set(data.setlist.map((s) => s.id));
  const rest = data.songs.filter((s) => !chosen.includes(s.id));
  // The band can put a setlist song on the ballot by hand, but random never does.
  const randomPool = rest.filter((s) => !inSet.has(s.id));

  return (
    <section className="mb-8">
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <h2 className="font-display text-2xl">Ballot</h2>
        <span className="font-display text-lg">
          {chosen.length} of {MAX_SONGS}
        </span>
      </div>
      {/* While editing, the save bar says what's unsaved, so this line stays quiet. */}
      {!dirty && (
        <p className="mb-3 text-sm">
          {saved.length
            ? 'Saved. Fans see these when voting opens.'
            : `Nothing saved yet. Skip this and ${MAX_SONGS} get picked at random when voting opens.`}
        </p>
      )}

      <h3 className="mb-2 text-sm font-semibold tracking-wide uppercase">On the ballot</h3>
      <ul className="mb-3 grid gap-2">
        {chosen.map((id) => (
          <li key={id}>
            <SongRow
              title={titles.get(id) ?? 'Unknown song'}
              on
              note={inSet.has(id) ? IN_SETLIST : undefined}
              onClick={() => setChosen((c) => c.filter((x) => x !== id))}
            />
          </li>
        ))}
        {Array.from({ length: MAX_SONGS - chosen.length }, (_, i) => (
          <li key={`spot-${i}`} className="border-2 border-dashed border-ink/40 px-3 py-3 text-muted-foreground">
            Open spot
          </li>
        ))}
      </ul>
      {/* Fills only the open spots and keeps the band's own picks. Nothing saves until they
          tap Save, so they can look the songs over first. */}
      {!full && randomPool.length > 0 && (
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            // A Set, because two quick taps can both draw from the same pool.
            setChosen((c) => [...new Set([...c, ...randomPicks(randomPool, MAX_SONGS - c.length).map((s) => s.id)])])
          }
        >
          Pick at random
        </Button>
      )}

      <h3 className="mt-6 mb-2 text-sm font-semibold tracking-wide uppercase">Not on the ballot</h3>
      {full && <p className="mb-2 text-sm">The ballot’s full. Take a song off to swap one in.</p>}
      <ul className="grid gap-2">
        {rest.map((s) => (
          <li key={s.id}>
            <SongRow
              title={s.title}
              on={false}
              note={inSet.has(s.id) ? IN_SETLIST : undefined}
              disabled={full}
              onClick={() => setChosen((c) => [...c, s.id])}
            />
          </li>
        ))}
      </ul>

      {/* Stays on screen while scrolling the list, but only when there's something to save
          or a failed save to explain. The error sits in the bar so it can't scroll out of view. */}
      {(dirty || error) && (
        <div className="sticky bottom-4 z-10 mt-4 grid gap-2 border-2 border-ink bg-card p-3 shadow-[4px_4px_0_var(--ink)]">
          <ErrorLine text={error} alert />
          {dirty && (
            <div className="flex items-center gap-2">
              <span className="flex-1 text-sm">{chosen.length < 2 ? 'Pick at least 2 songs.' : 'Not saved yet.'}</span>
              <Button variant="outline" disabled={busy} onClick={() => setChosen(saved)}>
                Undo
              </Button>
              <Button disabled={busy || chosen.length < 2} onClick={() => change({ kind: 'songs', songIds: chosen })}>
                Save ballot
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

// What the vote has done for the fan-pick row so far.
function fanPickNote({ results, state }: Data) {
  const top = Math.max(0, ...results.map((s) => s.votes));
  if (!top) return state === 'early' ? 'Fans vote on the night' : 'No votes yet';
  const leaders = results
    .filter((s) => s.votes === top)
    .map((s) => s.title)
    .join(' / ');
  return state === 'open' ? `Leading: ${leaders}` : `Won: ${leaders}`;
}

// What the band plays, in order. The fan-pick row is where the vote winner goes; take it out
// on a night with no room for it. Random ballot picks skip setlist songs, but a song can still
// go on the ballot by hand. Each change saves right away, even during voting.
function Setlist({ data }: { data: Data }) {
  const { change, busy, error } = useChange(data.show.id);
  const ids = data.setlist.map((s) => s.id);
  const onBallot = new Set(data.results.map((s) => s.id));
  const options = data.songs.filter((s) => !ids.includes(s.id));
  const hasFanPick = ids.includes(FAN_PICK);
  const save = (songIds: number[]) => change({ kind: 'setlist', songIds });

  return (
    <section className="mb-8">
      <h2 className="mb-3 font-display text-2xl">Tonight’s setlist</h2>
      {data.setlist.length > 0 && (
        <ol className={cn(PANEL, 'mb-3 grid gap-1 p-2')}>
          {data.setlist.map((s, i) => (
            <li key={s.id} className={cn('flex items-center gap-3 pl-2', s.id === FAN_PICK && 'on-highlighter')}>
              <span className="w-5 shrink-0 text-right font-display">{i + 1}</span>
              {s.id === FAN_PICK ? (
                <span className="flex-1">
                  <span className="font-display text-lg">Fan pick</span>
                  <span className="block text-sm">{fanPickNote(data)}</span>
                </span>
              ) : (
                <span className="flex-1">{s.title}</span>
              )}
              <Button
                size="icon-lg"
                variant="ghost"
                disabled={busy}
                aria-label={s.id === FAN_PICK ? 'Remove the fan pick' : `Take ${s.title} out of the setlist`}
                onClick={() => save(ids.filter((x) => x !== s.id))}
              >
                <X />
              </Button>
            </li>
          ))}
        </ol>
      )}
      {/* A native picker: on a phone it opens the system list, which is easy to scroll and tap. */}
      <select
        value=""
        disabled={busy || (!options.length && hasFanPick)}
        onChange={(e) => save([...ids, Number(e.target.value)])}
        aria-label="Add a song to the setlist"
        className="h-12 w-full border-2 border-ink bg-card px-3 text-lg disabled:opacity-60"
      >
        <option value="" disabled>
          {options.length || !hasFanPick ? '+ Add a song' : 'Every song is in the setlist'}
        </option>
        {!hasFanPick && <option value={FAN_PICK}>★ Fan pick (whatever wins the vote)</option>}
        {options.map((s) => (
          <option key={s.id} value={s.id}>
            {onBallot.has(s.id) ? `${s.title} (on the ballot)` : s.title}
          </option>
        ))}
      </select>
      <ErrorLine text={error} alert />
    </section>
  );
}

function SongRow({
  title,
  on,
  note,
  disabled,
  onClick,
}: {
  title: string;
  on: boolean;
  note?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-3 border-2 border-ink px-3 py-2.5 text-left disabled:opacity-40',
        on ? 'on-highlighter font-display text-lg' : 'bg-card',
      )}
    >
      <span
        aria-hidden
        className={cn(
          'grid size-6 shrink-0 place-items-center border-2 border-ink',
          on ? 'bg-ink text-highlighter' : 'bg-card',
        )}
      >
        {on && <Check className="size-4" strokeWidth={3} />}
      </span>
      <span className="flex-1">
        {title}
        {note && <span className="block font-sans text-sm font-normal">{note}</span>}
      </span>
      <span className="text-sm font-normal">{on ? 'Remove' : 'Add'}</span>
    </button>
  );
}

function SetTime({ data }: { data: Data }) {
  const { change, busy, error } = useChange(data.show.id);
  const [value, setValue] = useState((data.show.setTime ?? data.show.startsAt).slice(0, 16));
  return (
    <section className="mb-8">
      <h2 className="mb-1 font-display text-2xl">When do you go on?</h2>
      <p className="mb-3 text-sm">
        Only if it’s later than the Bandsintown time ({formatWhen(localToDate(data.show.startsAt))}). Voting closes 30
        minutes before.
      </p>
      <div className="flex flex-wrap gap-2">
        <Input
          type="datetime-local"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="h-10 w-auto border-2 border-ink bg-card"
        />
        <Button disabled={busy || !value} onClick={() => change({ kind: 'setTime', setTime: value })}>
          Save
        </Button>
        {data.show.setTime && (
          <Button variant="outline" disabled={busy} onClick={() => change({ kind: 'setTime', setTime: null })}>
            Use Bandsintown time
          </Button>
        )}
      </div>
      <ErrorLine text={error} alert />
    </section>
  );
}
