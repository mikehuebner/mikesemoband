// One show, for the band, in two tabs: the setlist, and the fan vote (when it runs, the ballot,
// and the results). Made for a phone. While voting's open it updates itself; otherwise tap Refresh.
import { Tabs } from '@base-ui/react/tabs';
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
import { createFileRoute, Link, notFound, useRouter } from '@tanstack/react-router';
import { cn } from 'cn';
import { Check, Copy, GripVertical, ListChecks, Search, Shuffle, X } from 'lucide-react';
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'motion/react';
import { type ReactNode, useEffect, useState } from 'react';

import { BackstagePage, noindex, PANEL, StateBadge } from '@/components/Backstage';
import { ErrorLine } from '@/components/ErrorLine';
import { Doodle } from '@/components/Scrapbook';
import { SwitchRow } from '@/components/SwitchRow';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { HOVER_WASH, useCollapse, useFloat } from '@/lib/list-motion';
import { SPRING } from '@/lib/motion';
import { site } from '@/lib/site';
import {
  CLOSES_AFTER_START_MS,
  FAN_PICK,
  formatTime,
  formatWhen,
  localDateTime,
  localToDate,
  MAX_SONGS,
  OPENS_BEFORE_MIN,
  randomPicks,
} from '@/lib/vote';
import type { ShowChange } from '@/server/vote';
import { backstageShowFn, changeShowFn } from '@/server/vote.functions';

type Tab = 'setlist' | 'vote';

export const Route = createFileRoute('/backstage/$eventId')({
  // The open tab is in the address, so Back and a reload keep it.
  validateSearch: (s: Record<string, unknown>): { tab?: Tab } => (s.tab === 'vote' ? { tab: 'vote' } : {}),
  loader: async ({ params, cause }) => {
    const show = await backstageShowFn({ data: { eventId: params.eventId } })
      .then((s) => s && { ...s, behind: false })
      .catch((e: unknown) => {
        // A reload of the page that's already up (live updates, Refresh, after a save) that
        // fails keeps what's on screen, so a dropped signal at the venue doesn't swap the page
        // for an error screen and throw away an unsaved edit.
        const last = cause === 'stay' ? lastGood.get(params.eventId) : undefined;
        if (!last) throw e;
        return { ...last, behind: true };
      });
    if (!show) throw notFound();
    if (typeof window !== 'undefined') lastGood.set(params.eventId, show);
    return show;
  },
  head: () => noindex,
  component: ShowDashboard,
});

type Data = NonNullable<Awaited<ReturnType<typeof backstageShowFn>>> & { behind: boolean };
// Browser only: the last data each show's page got.
const lastGood = new Map<string, Data>();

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
      await router.invalidate().catch(() => setError('Saved, but the page didn’t update. Reload it.'));
    } else {
      setError(res.error);
    }
    setBusy(false);
    return res.ok;
  };
  return { change, busy, error };
}

const IN_SETLIST = 'Already in the setlist';
// About 50 phones at a show, so this is plenty fresh and still cheap.
const LIVE_EVERY_MS = 5_000;

function ShowDashboard() {
  const data = Route.useLoaderData();
  const { tab = 'setlist' } = Route.useSearch();
  const navigate = Route.useNavigate();
  const router = useRouter();
  const { show, state } = data;
  // While fans can vote, votes come in on their own, so the page keeps up without a tap.
  // Skipped while the tab's in the background. Unsaved edits survive it (see useDraft), and so
  // does a poll that fails (see the loader).
  useEffect(() => {
    if (state !== 'open') return;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void router.invalidate();
    }, LIVE_EVERY_MS);
    return () => clearInterval(timer);
  }, [state, router]);

  return (
    <BackstagePage tab="shows">
      <h2 className="font-display text-3xl">{show.venue}</h2>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <span>
          {formatWhen(localToDate(show.startsAt))} • {show.city}
        </span>
        <StateBadge state={state} />
        {state !== 'open' && (
          <Button size="sm" variant="outline" onClick={() => router.invalidate()}>
            Refresh
          </Button>
        )}
        <Link to="/vote/$eventId" params={{ eventId: show.id }} className="text-sm underline underline-offset-4">
          Fan page
        </Link>
        <a
          href={`https://www.bandsintown.com/e/${show.id}`}
          target="_blank"
          rel="noreferrer"
          className="text-sm underline underline-offset-4"
        >
          See on Bandsintown
        </a>
        <a
          href={site.bandsintownEdit}
          target="_blank"
          rel="noreferrer"
          className="text-sm underline underline-offset-4"
        >
          Edit on Bandsintown
        </a>
      </div>
      {/* Always mounted, even empty, so screen readers announce it when it fills in. */}
      <p role="status" className={cn('text-sm text-destructive', data.behind && '-mt-4 mb-6')}>
        {data.behind &&
          (state === 'open' ? 'No connection. Still trying…' : 'No connection, so this may be out of date.')}
      </p>

      <Tabs.Root
        value={tab}
        onValueChange={(v) =>
          navigate({ search: v === 'vote' ? { tab: 'vote' } : {}, replace: true, resetScroll: false })
        }
      >
        {/* Both panels stay mounted, so an unsaved ballot survives a look at the setlist. */}
        <Tabs.List className="mb-6 grid grid-cols-2 border-2 border-ink bg-card p-1">
          <Tabs.Tab value="setlist" className={TAB}>
            Setlist
          </Tabs.Tab>
          <Tabs.Tab value="vote" className={TAB}>
            Fan vote
          </Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="setlist" keepMounted>
          <Setlist data={data} />
        </Tabs.Panel>
        <Tabs.Panel value="vote" keepMounted>
          <VoteStage data={data} />
        </Tabs.Panel>
      </Tabs.Root>
    </BackstagePage>
  );
}

const TAB =
  'py-2 text-center font-display text-lg sm:text-xl data-active:on-highlighter not-data-active:hover:bg-muted';

// Each stage of the vote gets its own look, so a glance says where the night is: an empty slot
// with no vote, a setup clipboard before it opens, a dark live scoreboard, the song to play once
// it closes, and a ticket stub afterwards. The editing tools sit below, wherever they still apply.
function VoteStage({ data }: { data: Data }) {
  const { state } = data;
  const allVotes = (heading: string) =>
    data.votes > 0 && (
      <section className="mb-8">
        <h2 className="font-display text-2xl">{heading}</h2>
        <p className="mb-3 text-sm">from {plural(data.visits, 'phone')} that opened the page</p>
        <Results data={data} />
      </section>
    );
  // One fixed order for every stage, so the switch and an unsaved ballot edit keep their place
  // (and focus) when the stage changes under them, by a tap here or another member's.
  return (
    <>
      {/* First, so turning the vote off never means scrolling past the song list. Gone once the
          show's over. */}
      {state !== 'over' && (
        <section className={cn(PANEL, 'mb-6 p-2')}>
          <VoteToggle data={data} />
        </section>
      )}
      {state === 'off' && (
        <section className="mb-8 border-2 border-dashed border-ink/40 px-4 py-6 text-center">
          <h2 className="font-display text-2xl">No fan vote this time</h2>
          <p className="mt-1 text-sm text-muted-foreground">Fans who scan only get the suggest-a-song box.</p>
        </section>
      )}
      {state === 'early' && <SetupClipboard data={data} />}
      {state === 'open' && <Scoreboard data={data} />}
      {state === 'closed' && <PlayThis data={data} />}
      {state === 'over' && <TicketStub data={data} />}
      {/* Results stay up if voting is switched off after votes came in. */}
      {state === 'off' && allVotes('Votes before it went off')}
      {state === 'closed' && allVotes('All the votes')}
      {state === 'over' && data.votes > 0 && <Results data={data} />}
      {/* The ballot can change right up until the deadline, even with votes in. */}
      {data.voteOn && !data.ballotLocked && <SongPicker data={data} />}
      {(state === 'open' || state === 'closed') && <VoteWindow data={data} />}
    </>
  );
}

// Whether fans get a vote at this show at all. Off by default. Switching it on fills the ballot
// with random songs not in the setlist, and adds the fan pick to the setlist.
function VoteToggle({ data }: { data: Data }) {
  const { change, busy, error } = useChange(data.show.id);
  return (
    <>
      <SwitchRow on={data.voteOn} disabled={busy} onClick={() => change({ kind: 'voteOn', on: !data.voteOn })}>
        <span className="font-display text-xl">Fan vote at this show</span>
      </SwitchRow>
      <ErrorLine text={error} alert />
    </>
  );
}

// Before it opens: what fans will get, on a clipboard, with the times to set.
function SetupClipboard({ data }: { data: Data }) {
  return (
    <section className={cn(PANEL, 'relative mt-3 mb-8 pt-7')}>
      <span
        aria-hidden
        className="absolute -top-3 left-1/2 h-6 w-24 -translate-x-1/2 rounded-sm border-2 border-ink bg-muted"
      />
      <h2 className="font-display text-2xl leading-tight">Opens {formatWhen(new Date(data.opensAt))}</h2>
      <ul className="mt-2 mb-4">
        <ChecklistItem done={data.ballot.length >= 2}>
          Ballot: {data.ballot.length} of {MAX_SONGS} songs{' '}
          <a href="#ballot" className="text-sm underline underline-offset-4">
            Edit
          </a>
        </ChecklistItem>
        <ChecklistItem done>Closes {formatWhen(new Date(data.closesAt))}</ChecklistItem>
      </ul>
      <VoteTimes data={data} />
    </section>
  );
}

function ChecklistItem({ done, children }: { done: boolean; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3 border-b-2 border-dashed border-ink/20 py-2 last:border-b-0">
      <span
        aria-hidden
        className={cn(
          'grid size-6 flex-none place-items-center border-2 border-ink',
          done ? 'on-highlighter' : 'bg-card',
        )}
      >
        {done && <Check className="size-4" strokeWidth={3} />}
      </span>
      <span>{children}</span>
    </li>
  );
}

// While voting's open: a dark scoreboard, so the live state can't be mistaken for any other.
function Scoreboard({ data }: { data: Data }) {
  const { change, busy, error } = useChange(data.show.id);
  return (
    <div className="mb-8">
      <section className="border-2 border-ink bg-inverse p-4 text-inverse-foreground shadow-[4px_4px_0_var(--ink)]">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xs font-black tracking-widest uppercase opacity-75">Votes in</h2>
            <p className="font-display text-6xl leading-none text-highlighter">{data.votes}</p>
            <p className="mt-1 text-sm opacity-75">from {plural(data.visits, 'phone')}</p>
          </div>
          <div className="text-right">
            <p className="text-xs font-black tracking-widest uppercase opacity-75">Closes</p>
            <p className="font-display text-2xl whitespace-nowrap">{formatTime(new Date(data.closesAt))}</p>
          </div>
        </div>
        {data.votes > 0 ? (
          <Results data={data} onBoard />
        ) : (
          <p className="border-2 border-dashed border-inverse-foreground/40 px-3 py-4 text-center">
            No votes yet. They show up here as they land.
          </p>
        )}
        <Button
          size="lg"
          className="mt-4 h-14 w-full border-inverse-foreground bg-marker-red text-2xl text-white shadow-none hover:bg-marker-red/85"
          disabled={busy}
          onClick={() => change({ kind: 'close', closed: true })}
        >
          Close voting now
        </Button>
      </section>
      {/* Off the dark board, where the error red is too faint to read. */}
      <ErrorLine text={error} alert />
    </div>
  );
}

// The top song (or songs, on a tie) and how many votes it got.
function leaders({ results }: Data) {
  const top = Math.max(0, ...results.map((s) => s.votes));
  return { top, titles: top ? results.filter((s) => s.votes === top).map((s) => s.title) : [] };
}

// Once it's closed: the song to play, big enough to read from the stage.
function PlayThis({ data }: { data: Data }) {
  const { change, busy, error } = useChange(data.show.id);
  const { top, titles } = leaders(data);
  const slot = data.setlist.findIndex((s) => s.id === FAN_PICK) + 1;
  const heading = titles.length > 1 ? 'It’s a tie' : 'The crowd wants';
  return (
    <section className="mb-8">
      <div className="relative -rotate-1 border-2 border-ink on-highlighter px-4 py-5 text-center shadow-[5px_5px_0_var(--ink)]">
        <Doodle kind="star" variant={1} className="absolute -top-4 -left-3 size-9 rotate-[-14deg] text-marker-red" />
        <Doodle kind="heart" variant={2} className="absolute -right-2 -bottom-3 size-8 rotate-12 text-print-purple" />
        <h2 className="text-xs font-black tracking-widest uppercase">{titles.length ? heading : 'Nobody voted'}</h2>
        <p className="mt-2 font-display text-4xl leading-none">
          {titles.length ? titles.join(' / ') : 'The fan pick is up to you'}
        </p>
        {top > 0 && (
          <p className="mt-2 text-sm">
            {top} of {plural(data.votes, 'vote')}
            {slot > 0 && ` • fan pick is song ${slot}`}
          </p>
        )}
      </div>
      {data.closedByBand && (
        <Button
          size="lg"
          variant="outline"
          className="mt-5 h-12 w-full text-lg"
          disabled={busy}
          onClick={() => change({ kind: 'close', closed: false })}
        >
          Reopen voting
        </Button>
      )}
      <ErrorLine text={error} alert />
    </section>
  );
}

// After the show: a ticket stub to look back on.
function TicketStub({ data }: { data: Data }) {
  const { titles } = leaders(data);
  const title = titles.length ? titles.join(' / ') : 'No votes came in';
  return (
    <section className="mb-8 grid rotate-1 grid-cols-[1fr_auto] border-2 border-ink bg-print-card text-print-ink shadow-[4px_4px_0_var(--ink)]">
      <div className="px-4 py-3">
        <h2 className="font-display text-2xl">{data.voteOn || data.votes > 0 ? title : 'No fan vote at this show'}</h2>
        {data.votes > 0 && (
          <p className="mt-1 text-sm">
            Fan pick • {plural(data.votes, 'vote')} from {plural(data.visits, 'phone')}
          </p>
        )}
      </div>
      <span
        aria-hidden
        className="grid rotate-180 place-items-center border-l-2 border-dashed border-print-ink px-2 text-xs font-black tracking-widest uppercase [writing-mode:vertical-rl]"
      >
        Admit one
      </span>
    </section>
  );
}

// When voting runs, with the times to set. Closing early and reopening are on the stage cards.
function VoteWindow({ data }: { data: Data }) {
  return (
    <section className="mb-8">
      <h2 className="mb-1 font-display text-2xl">Voting</h2>
      <p className="mb-4">
        Fans can vote from <strong>{formatWhen(new Date(data.opensAt))}</strong> until{' '}
        <strong>{formatWhen(new Date(data.closesAt))}</strong>
        {data.closedByBand && ' (you closed it early)'}.
      </p>
      <VoteTimes data={data} />
    </section>
  );
}

// Live while voting's open: bars grow as votes land, and a song that overtakes another slides
// past it rather than jumping. On the dark scoreboard the rows drop their paper look.
function Results({ data, onBoard = false }: { data: Data; onBoard?: boolean }) {
  const reduce = useReducedMotion();
  const { top } = leaders(data);
  return (
    <ol className="grid gap-2">
      {data.results.map((s) => {
        const share = s.votes / data.votes;
        const winning = top > 0 && s.votes === top;
        return (
          <motion.li
            key={s.id}
            layout={reduce ? false : 'position'}
            transition={{ type: 'spring', ...SPRING }}
            // Not PANEL: its bg-card would cover the winner's yellow.
            className={cn(
              'relative overflow-hidden border-2 p-3',
              onBoard ? 'border-inverse-foreground/70' : 'border-ink shadow-[4px_4px_0_var(--ink)]',
              winning ? 'on-highlighter' : !onBoard && 'bg-card',
            )}
          >
            {!winning && (
              <span
                aria-hidden
                className="absolute inset-y-0 left-0 bg-highlighter/40 transition-[width] duration-500 motion-reduce:transition-none"
                style={{ width: `${share * 100}%` }}
              />
            )}
            <span className="relative flex justify-between gap-4 font-display text-lg">
              <span>{s.title}</span>
              <span>
                {s.votes} <span className="text-sm">({Math.round(share * 100)}%)</span>
              </span>
            </span>
          </motion.li>
        );
      })}
    </ol>
  );
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

// The ballot, numbered, with the open spots shown, so it's obvious what fans will see. Songs go
// on in the same sheet as the setlist's: a checklist of every song with a search on top. Changes
// only count once saved, and can be made mid-vote: a song taken off loses its votes (those
// phones get to vote again), and a song put on starts at 0.
function SongPicker({ data }: { data: Data }) {
  const { change, busy, error } = useChange(data.show.id);
  const collapse = useCollapse();
  const float = useFloat();
  const saved = data.ballot.map((s) => s.id);
  const [chosen, setChosen, undo, overtaken] = useDraft(saved);
  const [picking, setPicking] = useState(false);
  // Ballot songs can have been hidden from the song list since, so look titles up in both.
  const titles = new Map([...data.songs, ...data.ballot].map((s) => [s.id, s.title]));
  const votesFor = new Map(data.ballot.map((s) => [s.id, s.votes]));
  const full = chosen.length >= MAX_SONGS;
  const dirty = chosen.join() !== saved.join();
  const inSet = new Set(data.setlist.map((s) => s.id));
  const rest = data.songs.filter((s) => !chosen.includes(s.id));
  // A ballot song hidden from the song list since still needs a way off.
  const catalog = [...new Set([...data.songs.map((s) => s.id), ...saved])];
  const title = (id: number) => titles.get(id) ?? 'Unknown song';
  const remove = (id: number) => setChosen((c) => c.filter((x) => x !== id));
  // A full ballot takes nothing more, so Enter in the search can't overfill it either.
  const toggle = (id: number) =>
    setChosen((c) => {
      if (c.includes(id)) return c.filter((x) => x !== id);
      return c.length < MAX_SONGS ? [...c, id] : c;
    });
  // The band can put a setlist song on the ballot by hand, but random never does.
  const randomPool = rest.filter((s) => !inSet.has(s.id));
  // Votes that saving would clear, for songs taken off in this edit.
  const clearing = saved.filter((id) => !chosen.includes(id)).reduce((n, id) => n + (votesFor.get(id) ?? 0), 0);
  // Said right by Save, so they're read before saving.
  const warnings = [
    { key: 'overtaken', show: overtaken, text: 'Someone else just changed the ballot. Saving replaces theirs.' },
    { key: 'clearing', show: clearing > 0, text: `Clears ${plural(clearing, 'vote')}. Those fans can vote again.` },
  ].filter((w) => dirty && w.show);
  const note = (id: number) => {
    const votes = votesFor.get(id);
    return [votes ? plural(votes, 'vote') : '', inSet.has(id) ? IN_SETLIST : ''].filter(Boolean).join(' • ');
  };

  // Rows come and go with useCollapse, so nothing pops.
  return (
    <section id="ballot" className="mb-8 scroll-mt-20">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="font-display text-2xl">Ballot</h2>
        <span className="font-display text-lg">
          {chosen.length} of {MAX_SONGS}
        </span>
      </div>
      {/* Only said when it isn't plain from the list itself. */}
      <AnimatePresence initial={false}>
        {!dirty && !saved.length && (
          <motion.div key="status" {...collapse}>
            <p className="pb-3 text-sm">Skip this and {MAX_SONGS} get picked at random when voting opens.</p>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex gap-2">
        <Button size="lg" className="h-12 flex-1 text-lg" onClick={() => setPicking(true)}>
          <ListChecks aria-hidden className="size-5" />
          Pick songs
        </Button>
        {/* Fills only the open spots and keeps the band's own picks. Nothing saves until they
            tap Save, so they can look the songs over first. */}
        <Button
          size="lg"
          variant="outline"
          className="h-12"
          disabled={full || !randomPool.length}
          onClick={() =>
            // A Set, because two quick taps can both draw from the same pool.
            setChosen((c) => [...new Set([...c, ...randomPicks(randomPool, MAX_SONGS - c.length).map((s) => s.id)])])
          }
        >
          <Shuffle aria-hidden />
          Random
        </Button>
      </div>

      <ol className={cn(PANEL, 'mt-3 p-2')}>
        <AnimatePresence initial={false}>
          {chosen.map((id, i) => (
            <motion.li key={id} {...collapse}>
              <div className={cn('flex items-center gap-1', HOVER_WASH)}>
                <span className="w-8 shrink-0 text-right font-display">{i + 1}</span>
                <span className="min-w-0 flex-1 py-2 pl-2">
                  {title(id)}
                  {note(id) && <span className="block text-sm text-muted-foreground">{note(id)}</span>}
                </span>
                <button
                  type="button"
                  onClick={() => remove(id)}
                  aria-label={`Remove ${title(id)}`}
                  className="grid size-11 shrink-0 place-items-center text-muted-foreground transition-colors hover:text-destructive"
                >
                  <X className="size-5" />
                </button>
              </div>
            </motion.li>
          ))}
          {Array.from({ length: MAX_SONGS - chosen.length }, (_, i) => (
            <motion.li key={`spot-${i}`} {...collapse}>
              <div className="flex items-center gap-1 text-muted-foreground">
                <span className="w-8 shrink-0 text-right font-display">{chosen.length + i + 1}</span>
                <span className="min-h-11 flex-1 py-2.5 pl-2 italic">Open spot</span>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>

      {/* Ticks change the unsaved ballot, so closing the sheet just leaves Save to tap. */}
      <Sheet open={picking} onOpenChange={setPicking}>
        <SongSheet
          heading="Ballot songs"
          count={full ? `${MAX_SONGS} of ${MAX_SONGS}. Untick one to swap.` : `${chosen.length} of ${MAX_SONGS}`}
          full={full}
          catalog={catalog}
          picked={chosen}
          title={title}
          note={note}
          onToggle={toggle}
        />
      </Sheet>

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
            {/* Screen readers hear these from the status line below instead. */}
            {warnings.map((w) => (
              <motion.p
                key={w.key}
                aria-hidden
                {...float}
                className="pointer-events-auto max-w-xs border-2 border-ink bg-card px-2 py-1 text-sm shadow-[3px_3px_0_var(--ink)]"
              >
                {w.text}
              </motion.p>
            ))}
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
      {/* Stays mounted, so screen readers announce a warning when it appears. */}
      <p role="status" className="sr-only">
        {warnings.map((w) => w.text).join(' ')}
      </p>
    </section>
  );
}

// The fan-pick row, with the song fans have voted for most so far (the winner once voting's
// done). Ties show every leader.
function fanPickTitle(data: Data) {
  const { titles } = leaders(data);
  return titles.length ? `Fan pick: ${titles.join(' / ')}` : 'Fan pick';
}

// dnd-kit treats an id of 0 as "nothing", and 0 is the fan pick, so rows get string ids.
const dragId = (id: number) => `song-${id}`;

// A local edit of a list the server owns (the setlist, the ballot). The edit shows until the
// server's list matches it, or it's undone. Waiting for the data, not for the save to return,
// matters: the router hands over new data a moment after the save resolves, and dropping the
// edit early flashes the old list.
function useDraft(saved: number[]) {
  const now = saved.join();
  // `from`: the saved list when the edit started.
  const [draft, setDraft] = useState<{ ids: number[]; from: string } | null>(null);
  // Gone once the saved list matches it, which is what saving it does.
  if (draft && draft.ids.join() === now) setDraft(null);
  const value = draft ? draft.ids : saved;
  const set = (next: number[] | ((ids: number[]) => number[])) =>
    setDraft((d) => ({
      ids: typeof next === 'function' ? next(d ? d.ids : saved) : next,
      from: d ? d.from : now,
    }));
  const reset = () => setDraft(null);
  // Someone else saved this list while the edit was open (live updates bring it in). The edit
  // is kept, so nothing typed is lost, but saving it replaces theirs.
  const overtaken = !!draft && draft.from !== now;
  return [value, set, reset, overtaken] as const;
}

// Lowercase, without accents or punctuation, so "dont" finds "Don't".
const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '');

// The songs with every typed word somewhere in the title, in any order. Titles that start with
// what was typed come first; otherwise the list keeps its own order.
function findSongs(ids: number[], label: (id: number) => string, query: string) {
  const q = fold(query).trim();
  const words = q.split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return ids
    .map((id) => ({ id, text: fold(label(id)) }))
    .filter(({ text }) => words.every((w) => text.includes(w)))
    .sort((a, b) => Number(b.text.startsWith(q)) - Number(a.text.startsWith(q)))
    .map((m) => m.id);
}

// The songs you're playing, in order: drag the handle to move one, tap × to drop it. Picking
// songs happens in a sheet over the page, a plain checklist of every song with a search on top,
// so nobody scrolls between the set and the song list. The fan pick is a spot for whatever wins
// the vote. Random ballot picks skip songs you're playing, but a song can still go on the ballot
// by hand. Each change saves right away; the sheet saves once, when it closes.
function Setlist({ data }: { data: Data }) {
  const { change, busy, error } = useChange(data.show.id);
  const collapse = useCollapse();
  // Shown while a save runs, so a dragged song stays where it was dropped.
  const [order, setOrder, resetOrder] = useDraft(data.setlist.map((s) => s.id));
  // The set as ticked in the sheet while it's open, and as it was when the sheet opened.
  const [picking, setPicking] = useState<{ ids: number[]; from: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onBallot = new Set(data.results.map((s) => s.id));
  // A song hidden from the song list after it went in the setlist still needs a way out.
  const listed = new Set(data.songs.map((s) => s.id));
  const songs = [...data.songs, ...data.setlist.filter((s) => s.id !== FAN_PICK && !listed.has(s.id))];
  const titles = new Map([[FAN_PICK, fanPickTitle(data)], ...songs.map((s): [number, string] => [s.id, s.title])]);
  const title = (id: number) => titles.get(id) ?? 'Unknown song';
  const note = (id: number) => (onBallot.has(id) ? 'On the ballot' : undefined);
  // No fan pick to offer when there's no vote.
  const catalog = [...(data.voteOn ? [FAN_PICK] : []), ...songs.map((s) => s.id)];

  const save = async (songIds: number[]) => {
    setOrder(songIds);
    if (!(await change({ kind: 'setlist', songIds }))) resetOrder();
  };
  // However the sheet closes (Done, a tap outside, Escape), what's ticked is kept. Compared with
  // the set as it opened, not as it is now: the page refreshes during a vote, and closing an
  // untouched sheet mustn't write over a bandmate's change made meanwhile.
  const closeSheet = () => {
    if (picking && picking.ids.join() !== picking.from) void save(picking.ids);
    setPicking(null);
  };
  // Plain text, numbered, with the show on top: pastes cleanly into Slack or anywhere else.
  const copy = () => {
    const show = `${data.show.venue}, ${data.show.city} • ${formatWhen(localToDate(data.show.startsAt))}`;
    const text = [show, '', ...order.map((id, i) => `${i + 1}. ${title(id)}`)].join('\n');
    setCopyError('');
    navigator.clipboard.writeText(text).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2_000);
      },
      () => setCopyError('Couldn’t copy. Try again.'),
    );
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
      <div className="flex gap-2">
        <Button
          size="lg"
          className="h-12 flex-1 text-lg"
          disabled={busy}
          onClick={() => setPicking({ ids: order, from: order.join() })}
        >
          <ListChecks aria-hidden className="size-5" />
          Pick songs
        </Button>
        <Button size="lg" variant="outline" className="h-12" disabled={!order.length} onClick={copy}>
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          {copied ? 'Copied' : 'Copy setlist'}
        </Button>
      </div>
      {/* The button's own label change isn't announced, so this says it. */}
      <p role="status" className="sr-only">
        {copied && 'Setlist copied'}
      </p>
      <ErrorLine text={error || copyError} alert />

      <DndContext
        id={`setlist-${data.show.id}`}
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[restrictToVerticalAxis]}
        onDragEnd={move}
      >
        <SortableContext items={order.map(dragId)} strategy={verticalListSortingStrategy}>
          <ol className={cn(PANEL, 'mt-4 p-2')}>
            <AnimatePresence initial={false}>
              {order.map((id, i) => (
                <SetlistRow
                  key={id}
                  id={id}
                  n={i + 1}
                  title={title(id)}
                  note={note(id)}
                  disabled={busy}
                  onRemove={() => save(order.filter((x) => x !== id))}
                />
              ))}
              {!order.length && (
                <motion.li key="empty" {...collapse}>
                  <p className="px-2 py-2">Nothing yet. Tap “Pick songs” to build the set.</p>
                </motion.li>
              )}
            </AnimatePresence>
          </ol>
        </SortableContext>
      </DndContext>

      <Sheet open={picking !== null} onOpenChange={(open) => !open && closeSheet()}>
        <SongSheet
          heading="Pick songs"
          count={`${(picking ? picking.ids : order).filter((id) => id !== FAN_PICK).length} playing`}
          catalog={catalog}
          picked={picking ? picking.ids : order}
          title={title}
          note={note}
          // Nothing to tick once the sheet is closing.
          onToggle={(id) =>
            setPicking((p) => p && { ...p, ids: p.ids.includes(id) ? p.ids.filter((x) => x !== id) : [...p.ids, id] })
          }
        />
      </Sheet>
    </section>
  );
}

// Every song as one checklist, A to Z, with a search that narrows it in place. A ticked song
// shows its spot in the list; a newly ticked one goes on the end. Once `full`, only ticked songs
// can be changed.
function SongSheet({
  heading,
  count,
  full = false,
  catalog,
  picked,
  title,
  note,
  onToggle,
}: {
  heading: string;
  count: string;
  full?: boolean;
  catalog: number[];
  picked: number[];
  title: (id: number) => string;
  note: (id: number) => string | undefined;
  onToggle: (id: number) => void;
}) {
  return (
    <SheetContent
      side="bottom"
      showCloseButton={false}
      // Nearly the whole phone screen, with a sliver of the page above so it reads as on top. A
      // fixed height, so it doesn't jump as a search shrinks the list. Set per side, to beat the
      // sheet's own data-[side=bottom]:h-auto.
      className="gap-0 border-2 border-ink bg-card text-base data-[side=bottom]:h-[90dvh] sm:mx-auto sm:max-w-lg"
    >
      <div className="flex items-center justify-between gap-3 border-b-2 border-ink px-4 py-3">
        <div>
          <SheetTitle className="font-display text-2xl leading-tight">{heading}</SheetTitle>
          <SheetDescription className="text-sm text-muted-foreground">{count}</SheetDescription>
        </div>
        <SheetClose render={<Button size="lg" className="h-11 px-5 text-lg" />}>Done</SheetClose>
      </div>
      {/* Its own component inside the popup, so the search starts empty each time it opens. */}
      <SongSearch full={full} catalog={catalog} picked={picked} title={title} note={note} onToggle={onToggle} />
    </SheetContent>
  );
}

// The search box and the checklist it narrows.
function SongSearch({
  full,
  catalog,
  picked,
  title,
  note,
  onToggle,
}: {
  full: boolean;
  catalog: number[];
  picked: number[];
  title: (id: number) => string;
  note: (id: number) => string | undefined;
  onToggle: (id: number) => void;
}) {
  const [query, setQuery] = useState('');
  const searching = query.trim() !== '';
  // The fan pick's title carries the leading song, which shouldn't make it match that song.
  const shown = searching ? findSongs(catalog, (id) => (id === FAN_PICK ? 'Fan pick' : title(id)), query) : catalog;
  // Type, Enter, type, Enter: ticks the top match and clears the box for the next title. Only
  // the top one, so a song that's already in never makes Enter tick a different one.
  const tickTopMatch = () => {
    const top = shown[0];
    if (!searching || top === undefined) return;
    if (!picked.includes(top)) onToggle(top);
    setQuery('');
  };

  return (
    <>
      <div className="border-b-2 border-ink/20 px-4 py-3">
        <label className="relative block">
          <span className="sr-only">Search songs</span>
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground"
          />
          {/* text-base on every screen, so a phone doesn't zoom in on focus. */}
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault();
              tickTopMatch();
            }}
            placeholder={`Search ${catalog.length} songs`}
            autoComplete="off"
            enterKeyHint="done"
            className="h-12 rounded-none border-2 border-ink bg-background pl-10 text-base md:text-base"
          />
        </label>
        {/* Stays mounted, so screen readers hear the count change as they type. */}
        <p role="status" className="sr-only">
          {searching && plural(shown.length, 'song')}
        </p>
      </div>
      {/* Only the list scrolls; the title, Done and the search stay put above it. */}
      <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {shown.map((id) => (
          <li key={id} className="border-b-2 border-dashed border-ink/20 last:border-b-0">
            <PickRow
              title={title(id)}
              note={note(id)}
              slot={picked.indexOf(id) + 1}
              disabled={full && !picked.includes(id)}
              onToggle={() => onToggle(id)}
            />
          </li>
        ))}
        {searching && !shown.length && (
          <li className="py-4">
            No song matches “{query.trim()}”. Add it, or turn it back on, on the{' '}
            <Link to="/backstage/songs" className="underline underline-offset-4">
              Songs
            </Link>{' '}
            page.
          </li>
        )}
      </ul>
    </>
  );
}

// One song in the sheet: a real checkbox, drawn big enough to hit on a phone. `slot` is its
// place in the set, or 0 when it isn't in it.
function PickRow({
  title,
  note,
  slot,
  disabled,
  onToggle,
}: {
  title: string;
  note?: string;
  slot: number;
  disabled: boolean;
  onToggle: () => void;
}) {
  const on = slot > 0;
  return (
    <label
      className={cn(
        '-mx-2 flex min-h-13 items-center gap-3 px-2 py-2 transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50',
        disabled ? 'opacity-40' : cn('cursor-pointer', HOVER_WASH),
      )}
    >
      <input type="checkbox" checked={on} disabled={disabled} onChange={onToggle} className="sr-only" />
      <span
        aria-hidden
        className={cn(
          'grid size-6 flex-none place-items-center border-2 border-ink',
          on ? 'on-highlighter' : 'bg-card',
        )}
      >
        {on && <Check className="size-4" strokeWidth={3} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block text-lg leading-snug', on && 'font-semibold')}>{title}</span>
        {note && <span className="block text-sm text-muted-foreground">{note}</span>}
      </span>
      {on && (
        <span className="font-display text-lg">
          <span className="sr-only">Song </span>#{slot}
        </span>
      )}
    </label>
  );
}

function SetlistRow({
  id,
  n,
  title,
  note,
  disabled,
  onRemove,
}: {
  id: number;
  n: number;
  title: string;
  note?: string;
  disabled: boolean;
  onRemove: () => void;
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
        <span className="min-w-0 flex-1 py-2 pl-1">
          {title}
          {note && <span className="block text-sm text-muted-foreground">{note}</span>}
        </span>
        <button
          type="button"
          disabled={disabled}
          onClick={onRemove}
          aria-label={`Remove ${title}`}
          className="grid size-11 shrink-0 place-items-center text-muted-foreground transition-colors hover:text-destructive disabled:opacity-40"
        >
          <X className="size-5" />
        </button>
      </div>
    </motion.li>
  );
}

// Minutes after the show time, or before it when negative.
type TimeChoice = { after: number; label: string };
const OPEN_CHOICES: TimeChoice[] = [
  { after: -24 * 60, label: 'Day before' },
  { after: -OPENS_BEFORE_MIN, label: '2 hours before' },
  { after: 0, label: 'At showtime' },
];
const CLOSE_CHOICES: TimeChoice[] = [
  { after: 0, label: 'At showtime' },
  { after: 30, label: '30 min in' },
  { after: 60, label: '1 hour in' },
];

// When voting opens and closes.
function VoteTimes({ data }: { data: Data }) {
  const { startsAt } = data.show;
  const start = localToDate(startsAt).getTime();
  return (
    <div className="grid gap-5">
      <VoteTime
        data={data}
        legend="Voting opens"
        choices={OPEN_CHOICES}
        savedAt={data.opensAt}
        toChange={(at) => ({ kind: 'voteOpens', before: Math.round((start - at.getTime()) / 60_000) })}
      />
      <VoteTime
        data={data}
        legend="Voting closes"
        choices={CLOSE_CHOICES}
        savedAt={data.closesAt}
        // Just the time: voting always ends on the show's own day, after it starts.
        day={startsAt.slice(0, 10)}
        // The usual time is saved as no time, so it moves along if the show does.
        toChange={(at) => ({
          kind: 'voteEnds',
          at: at.getTime() === start + CLOSES_AFTER_START_MS ? null : localDateTime(at),
        })}
      />
    </div>
  );
}

type VoteTimeProps = {
  data: Data;
  legend: string;
  choices: TimeChoice[];
  savedAt: string;
  // The only day it can be on. Without one, "Other" asks for the day too.
  day?: string;
  toChange: (at: Date) => ShowChange;
};

// One of the vote's times, picked relative to the Bandsintown show time, which is where most shows
// want it. "Other" is any time at all. Presets save on tap.
function VoteTime({ data, legend, choices, savedAt, day, toChange }: VoteTimeProps) {
  const { change, busy, error } = useChange(data.show.id);
  const collapse = useCollapse();
  const start = localToDate(data.show.startsAt).getTime();
  const at = (after: number) => new Date(start + after * 60_000);
  const current = new Date(savedAt);
  const field = localDateTime(current).slice(day ? 11 : 0);
  const saved = choices.find((c) => at(c.after).getTime() === current.getTime())?.after ?? 'other';
  // A tap shows right away, until the saved time changes. Not a `key` remount: that would
  // throw keyboard focus out of the radios after every save.
  const [draft, setDraft] = useState<{ choice: number | 'other'; from: string } | null>(null);
  const choice = draft && draft.from === savedAt ? draft.choice : saved;
  const [time, setTime] = useState(field);

  const save = async (next: number | 'other', picked: Date) => {
    setDraft({ choice: next, from: savedAt });
    // A failed "Other" save keeps its field open, so the time can be fixed and tried again.
    if (!(await change(toChange(picked))) && next !== 'other') setDraft(null);
  };
  // Arrow keys move through radios and fire this for each one; a save already running wins.
  const pick = (after: number) => {
    if (busy) return;
    if (after === saved) return setDraft(null);
    void save(after, at(after));
  };
  const pickOther = () => {
    if (busy) return;
    setTime(field);
    setDraft({ choice: 'other', from: savedAt });
  };
  const name = `${legend}-${data.show.id}`;

  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold tracking-wide uppercase">{legend}</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {choices.map((c) => (
          <TimeOption
            key={c.after}
            name={name}
            checked={choice === c.after}
            onChange={() => pick(c.after)}
            title={formatTime(at(c.after))}
            note={c.label}
          />
        ))}
        <TimeOption
          name={name}
          checked={choice === 'other'}
          onChange={pickOther}
          title="Other"
          note={saved === 'other' ? (day ? formatTime : formatWhen)(current) : 'Pick a time'}
        />
      </div>
      <AnimatePresence initial={false}>
        {choice === 'other' && (
          <motion.div key="other" {...collapse}>
            <div className="flex flex-wrap items-center gap-2 pt-3">
              <Input
                type={day ? 'time' : 'datetime-local'}
                // Also keeps the year to four digits.
                max={day ? undefined : localDateTime(new Date(data.closesAt))}
                value={time}
                onChange={(e) => setTime(e.target.value)}
                aria-label={`${legend} at`}
                className="h-10 w-auto border-2 border-ink bg-card"
              />
              <Button
                disabled={busy || !time}
                onClick={() => save('other', localToDate(day ? `${day}T${time}` : time))}
              >
                Save
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <ErrorLine text={error} alert />
    </fieldset>
  );
}

// One choice in a time picker: a real radio button, drawn as a card.
function TimeOption({
  name,
  checked,
  onChange,
  title,
  note,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  title: string;
  note: string;
}) {
  return (
    <label
      className={cn(
        'flex cursor-pointer flex-col items-center border-2 border-ink px-2 py-2 text-center shadow-[3px_3px_0_var(--ink)] transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50 has-disabled:cursor-default',
        checked ? 'on-highlighter' : cn('bg-card', HOVER_WASH),
      )}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
      <span className="font-display text-xl">{title}</span>
      <span className="text-sm">{note}</span>
    </label>
  );
}
