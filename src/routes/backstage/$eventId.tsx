import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
// One show, for the band: the setlist, then the fan vote (ballot, results, numbers, set time).
// Made for a phone. Nothing refreshes on its own; tap Refresh.
import { createFileRoute, Link, notFound, useRouter } from '@tanstack/react-router';
import { cn } from 'cn';
import { Check, GripVertical } from 'lucide-react';
import { AnimatePresence, motion, useIsPresent } from 'motion/react';
import { useState } from 'react';

import { BackstagePage, noindex, PANEL, Stat, StateBadge } from '@/components/Backstage';
import { ErrorLine } from '@/components/ErrorLine';
import { SwitchRow } from '@/components/SwitchRow';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { HOVER_WASH, useCollapse, useFloat, usePress } from '@/lib/list-motion';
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

// Sends one change, then reloads the page data. Resolves to whether it saved.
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
    if (res.ok) {
      // If only the reload fails, the change is still saved; the page is just behind.
      await router.invalidate().catch(() => setError('Saved, but the page didn’t update. Tap Refresh.'));
    } else {
      setError(res.error);
    }
    setBusy(false);
    return res.ok;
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

      {/* Keyed so the field shows the saved time again after a save or reset. */}
      <SetTime key={show.setTime ?? ''} data={data} />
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
        <SongPicker data={data} />
      )}
      <FanNumbers data={data} />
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
  const collapse = useCollapse();
  const float = useFloat();
  const saved = data.results.map((s) => s.id);
  const [chosen, setChosen, undo] = useDraft(saved);
  // Ballot songs can have been hidden from the song list since, so look titles up in both.
  const titles = new Map([...data.songs, ...data.results].map((s) => [s.id, s.title]));
  const full = chosen.length >= MAX_SONGS;
  const dirty = chosen.join() !== saved.join();
  const inSet = new Set(data.setlist.map((s) => s.id));
  const rest = data.songs.filter((s) => !chosen.includes(s.id));
  // The band can put a setlist song on the ballot by hand, but random never does.
  const randomPool = rest.filter((s) => !inSet.has(s.id));

  // Rows and notes come and go with useCollapse, so nothing pops. Gaps are
  // padding inside each item (pr-1 leaves room for a row's shadow), never `gap`.
  return (
    <section className="mb-8">
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <h2 className="font-display text-2xl">Ballot</h2>
        <span className="font-display text-lg">
          {chosen.length} of {MAX_SONGS}
        </span>
      </div>
      {/* While editing, the floating Save button is the reminder, so this line steps aside. */}
      <AnimatePresence initial={false}>
        {!dirty && (
          <motion.div key="status" {...collapse}>
            <p className="pb-3 text-sm">
              {saved.length
                ? 'Saved. Fans see these when voting opens.'
                : `Nothing saved yet. Skip this and ${MAX_SONGS} get picked at random when voting opens.`}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      <h3 className="mb-2 text-sm font-semibold tracking-wide uppercase">On the ballot</h3>
      <ul className="mb-1">
        <AnimatePresence initial={false}>
          {chosen.map((id) => (
            <motion.li key={id} {...collapse}>
              <div className="pr-1 pb-2">
                <SongRow
                  title={titles.get(id) ?? 'Unknown song'}
                  on
                  note={inSet.has(id) ? IN_SETLIST : undefined}
                  onClick={() => setChosen((c) => c.filter((x) => x !== id))}
                />
              </div>
            </motion.li>
          ))}
          {Array.from({ length: MAX_SONGS - chosen.length }, (_, i) => (
            <motion.li key={`spot-${i}`} {...collapse}>
              <div className="pr-1 pb-2">
                <div className="border-2 border-dashed border-ink/40 px-3 py-3 text-muted-foreground">Open spot</div>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {/* Fills only the open spots and keeps the band's own picks. Nothing saves until they
          tap Save, so they can look the songs over first. */}
      <AnimatePresence initial={false}>
        {!full && randomPool.length > 0 && (
          <motion.div key="random" {...collapse}>
            <div className="pr-1 pb-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  // A Set, because two quick taps can both draw from the same pool.
                  setChosen((c) => [
                    ...new Set([...c, ...randomPicks(randomPool, MAX_SONGS - c.length).map((s) => s.id)]),
                  ])
                }
              >
                Pick at random
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <h3 className="mt-6 mb-2 text-sm font-semibold tracking-wide uppercase">Not on the ballot</h3>
      <AnimatePresence initial={false}>
        {full && (
          <motion.div key="full" {...collapse}>
            <p className="pb-2 text-sm">The ballot’s full. Take a song off to swap one in.</p>
          </motion.div>
        )}
      </AnimatePresence>
      <ul>
        <AnimatePresence initial={false}>
          {rest.map((s) => (
            <motion.li key={s.id} {...collapse}>
              <div className="pr-1 pb-2">
                <SongRow
                  title={s.title}
                  on={false}
                  note={inSet.has(s.id) ? IN_SETLIST : undefined}
                  disabled={full}
                  onClick={() => setChosen((c) => [...c, s.id])}
                />
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      {/* Undo and Save float at the bottom of the screen while the ballot has unsaved changes, so
          they're in reach anywhere in the list. A failed save's error floats just above them,
          where it can't scroll out of view. The wrapper lets taps through its empty parts. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-20">
        <div className="mx-auto flex max-w-3xl flex-col items-end gap-2 px-4">
          <AnimatePresence initial={false}>
            {error && (
              <motion.p
                key="error"
                role="alert"
                {...float}
                className="pointer-events-auto border-2 border-ink bg-card px-2 py-1 font-display text-destructive shadow-[3px_3px_0_var(--ink)]"
              >
                {error}
              </motion.p>
            )}
            {dirty && (
              <motion.div key="save" {...float} className="pointer-events-auto flex gap-2">
                <Button size="lg" variant="outline" disabled={busy} onClick={undo}>
                  Undo
                </Button>
                {/* The ballot needs 2 songs, and the button says so itself. It stays focusable
                    while disabled, so a keyboard or screen reader user still reaches that hint. */}
                <Button
                  size="lg"
                  focusableWhenDisabled
                  className="data-disabled:opacity-50"
                  disabled={busy || chosen.length < 2}
                  onClick={() => change({ kind: 'songs', songIds: chosen })}
                >
                  {chosen.length < 2 ? 'Pick 2+' : 'Save ballot'}
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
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

// dnd-kit treats an id of 0 as "nothing", and 0 is the fan pick, so rows get string ids.
const dragId = (id: number) => `song-${id}`;

// A local edit of a list the server owns (the setlist, the ballot). The edit shows until the
// server's list changes, from a save or a reload; then the server's list shows again. Waiting
// for the data, not for the save to return, matters: the router hands over new data a moment
// after the save resolves, and dropping the edit early flashes the old list.
function useDraft(saved: number[]) {
  const from = saved.join();
  const [draft, setDraft] = useState<{ ids: number[]; from: string } | null>(null);
  if (draft && draft.from !== from) setDraft(null);
  const value = draft ? draft.ids : saved;
  const set = (next: number[] | ((ids: number[]) => number[])) =>
    setDraft((d) => {
      const current = d && d.from === from ? d.ids : saved;
      return { ids: typeof next === 'function' ? next(current) : next, from };
    });
  const reset = () => setDraft(null);
  return [value, set, reset] as const;
}

// The songs you're playing, in order: drag the handle to move one, switch it off to drop it.
// Below are the rest; switch one on and it goes to the end. The fan pick is a spot for
// whatever wins the vote. Random ballot picks skip songs you're playing, but a song can still
// go on the ballot by hand. Each change saves right away.
function Setlist({ data }: { data: Data }) {
  const { change, busy, error } = useChange(data.show.id);
  const collapse = useCollapse();
  // Shown while a save runs, so a dragged song stays where it was dropped.
  const [order, setOrder, resetOrder] = useDraft(data.setlist.map((s) => s.id));
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onBallot = new Set(data.results.map((s) => s.id));
  // A song hidden from the song list after it went in the setlist still needs a way out.
  const listed = new Set(data.songs.map((s) => s.id));
  const songs = [...data.songs, ...data.setlist.filter((s) => s.id !== FAN_PICK && !listed.has(s.id))];
  const titles = new Map([[FAN_PICK, '★ Fan pick'], ...songs.map((s): [number, string] => [s.id, s.title])]);
  const note = (id: number) => {
    if (id === FAN_PICK) return fanPickNote(data);
    if (onBallot.has(id)) return 'On the ballot';
  };
  const rest = [FAN_PICK, ...songs.map((s) => s.id)].filter((id) => !order.includes(id));

  const save = async (songIds: number[]) => {
    setOrder(songIds);
    if (!(await change({ kind: 'setlist', songIds }))) resetOrder();
  };
  const move = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const ids = order.map(dragId);
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from < 0 || to < 0) return;
    void save(arrayMove(order, from, to));
  };

  return (
    <section className="mb-8">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="font-display text-2xl">Tonight’s setlist</h2>
        <span className="font-display text-lg">{order.filter((id) => id !== FAN_PICK).length} playing</span>
      </div>
      <DndContext
        id={`setlist-${data.show.id}`}
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[restrictToVerticalAxis]}
        onDragEnd={move}
      >
        <SortableContext items={order.map(dragId)} strategy={verticalListSortingStrategy}>
          <ol className={cn(PANEL, 'mb-6 p-2')}>
            <AnimatePresence initial={false}>
              {order.map((id, i) => (
                <SetlistRow
                  key={id}
                  id={id}
                  n={i + 1}
                  title={titles.get(id) ?? 'Unknown song'}
                  note={note(id)}
                  disabled={busy}
                  onToggle={() => save(order.filter((x) => x !== id))}
                />
              ))}
              {!order.length && (
                <motion.li key="empty" {...collapse}>
                  <p className="px-2 py-2">Nothing yet. Switch songs on below.</p>
                </motion.li>
              )}
            </AnimatePresence>
          </ol>
        </SortableContext>
      </DndContext>

      <AnimatePresence initial={false}>
        {rest.length > 0 && (
          <motion.div key="rest" {...collapse}>
            <h3 className="mb-2 text-sm font-semibold tracking-wide uppercase">Not playing</h3>
            <ul className={cn(PANEL, 'p-2')}>
              <AnimatePresence initial={false}>
                {rest.map((id) => (
                  <motion.li key={id} {...collapse}>
                    <SwitchRow on={false} note={note(id)} disabled={busy} onClick={() => save([...order, id])}>
                      {titles.get(id)}
                    </SwitchRow>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
      <ErrorLine text={error} alert />
    </section>
  );
}

function SetlistRow({
  id,
  n,
  title,
  note,
  disabled,
  onToggle,
}: {
  id: number;
  n: number;
  title: string;
  note?: string;
  disabled: boolean;
  onToggle: () => void;
}) {
  const collapse = useCollapse();
  // A row on its way out has already left the order, so it mustn't be dragged.
  const present = useIsPresent();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: dragId(id),
    disabled: disabled || !present,
  });
  // The outer row animates its height in and out; the inner one is what dnd-kit moves.
  return (
    <motion.li {...collapse}>
      <div
        ref={setNodeRef}
        style={{
          // Translate, not Transform: rows differ in height, and scaling would squash them.
          transform: CSS.Translate.toString(transform),
          // dnd-kit's transition is for the slide and replaces any from a class, so the hover
          // wash and the lift below are listed here too.
          transition: [transition, 'scale 150ms ease-out', 'box-shadow 150ms ease-out', 'background-color 150ms']
            .filter(Boolean)
            .join(', '),
        }}
        className={cn(
          'group flex items-center gap-1 bg-card motion-reduce:transition-none!',
          HOVER_WASH,
          // Picked up: it lifts off the page. `scale` is its own CSS property, so it doesn't
          // fight dnd-kit's transform; with reduced motion only the border and shadow show.
          isDragging && 'relative z-10 border-2 border-ink shadow-[6px_6px_0_var(--ink)] motion-safe:scale-[1.02]',
        )}
      >
        {/* Only the handle starts a drag, so the rest of the row still scrolls the page. It isn't
            disabled while a save runs, since that would drop keyboard focus mid-reorder; dnd-kit
            marks it aria-disabled and ignores it instead. */}
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Move ${title}`}
          className="grid h-12 w-11 shrink-0 cursor-grab touch-none place-items-center text-muted-foreground transition-colors group-hover:text-foreground active:cursor-grabbing aria-disabled:opacity-40"
        >
          <GripVertical className="size-5" />
        </button>
        <span className="w-6 shrink-0 text-right font-display">{n}</span>
        <div className="min-w-0 flex-1">
          {/* The whole row washes on hover, handle and number too, so this part doesn't add its own. */}
          <SwitchRow on note={note} disabled={disabled} onClick={onToggle} className="hover:bg-transparent">
            {title}
          </SwitchRow>
        </div>
      </div>
    </motion.li>
  );
}

// One song in the ballot picker. It works like a real button: held down, it sinks into its
// ink shadow and gives a little under your thumb, then springs back. With reduced motion only
// the shadow changes.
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
  const press = usePress();
  return (
    <motion.button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      {...press}
      className={cn(
        'flex w-full items-center gap-3 border-2 border-ink px-3 py-2.5 text-left shadow-[3px_3px_0_var(--ink)] transition-[background-color,box-shadow,translate] duration-100 enabled:active:shadow-[1px_1px_0_var(--ink)] disabled:opacity-40 motion-safe:enabled:active:translate-x-[2px] motion-safe:enabled:active:translate-y-[2px]',
        on ? 'on-highlighter font-display text-lg' : cn('bg-card', !disabled && HOVER_WASH),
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
    </motion.button>
  );
}

function SetTime({ data }: { data: Data }) {
  const { change, busy, error } = useChange(data.show.id);
  // Just the time: the set is always on the show's own day, and voting is over by midnight anyway.
  const day = data.show.startsAt.slice(0, 10);
  // Empty until saved: prefilling the show time would close voting earlier than the default.
  const [value, setValue] = useState(data.show.setTime?.slice(11, 16) ?? '');
  const closes = <strong>{formatWhen(new Date(data.closesAt))}</strong>;
  return (
    <section className="mb-8">
      <h2 className="mb-1 font-display text-2xl">When do you go on?</h2>
      <p className="mb-3 text-sm">
        {data.show.setTime ? (
          <>Voting closes {closes}, 30 minutes before you go on.</>
        ) : (
          <>
            Voting closes {closes}, an hour after the Bandsintown time. Set when you go on only if that doesn’t fit, and
            voting will close 30 minutes before your set.
          </>
        )}
      </p>
      <div className="flex flex-wrap gap-2">
        <Input
          type="time"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-label="Set time"
          className="h-10 w-auto border-2 border-ink bg-card"
        />
        <Button disabled={busy || !value} onClick={() => change({ kind: 'setTime', setTime: `${day}T${value}` })}>
          Save
        </Button>
        {data.show.setTime && (
          <Button variant="outline" disabled={busy} onClick={() => change({ kind: 'setTime', setTime: null })}>
            Clear
          </Button>
        )}
      </div>
      <ErrorLine text={error} alert />
    </section>
  );
}
