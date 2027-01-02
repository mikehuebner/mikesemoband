import NumberFlow, { NumberFlowGroup } from '@number-flow/react';
// What a fan sees after scanning the QR: vote for one of tonight's songs, or suggest one.
// No results here. Only the not-yet-open page refreshes on its own, to bring up the ballot.
import { createFileRoute, Link, notFound, useRouter } from '@tanstack/react-router';
import { cn } from 'cn';
import { Check, LoaderCircleIcon } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';

import { BandsintownWidget } from '@/components/BandsintownWidget';
import { ErrorLine } from '@/components/ErrorLine';
import { Doodle, Pin, tilts } from '@/components/Scrapbook';
import { SectionHeading } from '@/components/SectionHeading';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useFloat } from '@/lib/list-motion';
import { SPRING } from '@/lib/motion';
import { site } from '@/lib/site';
import { useTheme } from '@/lib/theme';
import { useTurnstile } from '@/lib/turnstile';
import { formatTime, formatWhen, localToDate, MAX_SUGGESTION, TURNSTILE_VOTE } from '@/lib/vote';
import { demoFn, fanPageFn, suggestFn, voteFn, type DemoAction } from '@/server/vote.functions';

export const Route = createFileRoute('/vote/$eventId')({
  validateSearch: (s: Record<string, unknown>): { from?: string } =>
    typeof s.from === 'string' ? { from: s.from.slice(0, 32) } : {},
  loaderDeps: ({ search }) => search,
  loader: async ({ params, deps, cause }) => {
    const page = await fanPageFn({ data: { eventId: params.eventId, from: deps.from } }).catch((e: unknown) => {
      // The not-yet-open page reloads itself, often as a phone wakes up before its signal
      // is back. If that fails, keep the poster up rather than an error screen.
      const last = cause === 'stay' ? lastGood.get(params.eventId) : undefined;
      if (last?.state !== 'early') throw e;
      return last;
    });
    if (!page) throw notFound();
    if (typeof window !== 'undefined') lastGood.set(params.eventId, page);
    return page;
  },
  head: () => ({ meta: [{ title: `Pick the song • ${site.name}` }, { name: 'robots', content: 'noindex' }] }),
  component: VotePage,
  notFoundComponent: () => (
    <main className="flex-1 paper">
      <div className="mx-auto max-w-xl px-4 py-12">
        <SectionHeading as="h1">Show not found</SectionHeading>
        <Link to="/vote" className={buttonVariants({ size: 'lg' })}>
          Go to tonight’s vote
        </Link>
      </div>
    </main>
  ),
});

type Page = NonNullable<Awaited<ReturnType<typeof fanPageFn>>>;
// Browser only: the last data each show's page got.
const lastGood = new Map<string, Page>();
const STICKER = 'border-2 border-ink bg-card p-5 shadow-[4px_4px_0_var(--ink)]';

function VotePage() {
  const page = Route.useLoaderData();
  const { from } = Route.useSearch();
  const router = useRouter();
  const { show, state } = page;

  // One widget for the page; a vote or a suggestion spends its token and it mints a new one.
  const box = useRef<HTMLDivElement>(null);
  const turnstile = useTurnstile(box, { enabled: state !== 'over', theme: useTheme(), action: TURNSTILE_VOTE });
  const refresh = () => router.invalidate();

  return (
    <main className="flex-1 paper pb-24">
      {state === 'early' && <OpensPoster page={page} />}
      <div className="mx-auto max-w-xl px-4 py-10">
        {/* The poster carries the show and the heading before voting opens. */}
        {state !== 'early' && (
          <>
            <p className="mb-2 font-display text-lg">
              {show.venue} • {formatWhen(localToDate(show.startsAt))}
            </p>
            {/* With no vote, the suggest box right below is all there is, so the heading just says so. */}
            <SectionHeading as="h1" className="mb-6">
              {state === 'off' ? 'No vote at this show' : 'Pick the song we play'}
            </SectionHeading>
          </>
        )}

        <BallotOrThanks page={page} from={from} turnstile={turnstile} refresh={refresh} />

        {state === 'closed' && (
          <div className={cn(STICKER, 'mb-8', tilts[2])}>
            <p className="font-display text-2xl">Sorry! You’ve missed your window</p>
            <p className="mt-2 text-lg">…but suggest a song you want to see!</p>
          </div>
        )}

        {state === 'over' ? (
          <div className={cn(STICKER, tilts[3])}>
            <p className="font-display text-2xl">That show’s over. Thanks for coming!</p>
            <Link to="/vote" className={cn(buttonVariants({ size: 'lg' }), 'mt-4')}>
              Next show
            </Link>
          </div>
        ) : (
          <SuggestBox page={page} turnstile={turnstile} onDone={refresh} />
        )}

        {/* Turnstile renders here; usually it passes on its own without a click. */}
        <div ref={box} className={cn('mt-6 min-h-[65px]', state === 'over' && 'hidden')} />
        <ErrorLine text={turnstile.error} alert />
      </div>
      {import.meta.env.DEV && <DemoBar page={page} onDone={refresh} />}
    </main>
  );
}

// Tear-off tabs along the poster's foot; the gaps are ones already torn off.
const TABS = [true, false, true, true, false, true];

// Before voting opens: a gig poster pinned to the corkboard, counting down to the ballot. It
// counts whole minutes and nothing on it animates, so there's nothing to pause.
function OpensPoster({ page }: { page: Page }) {
  const router = useRouter();
  const opens = new Date(page.opensAt);
  const left = useTimeLeft(page.opensAt, page.now);
  // Round up, so it never shows 0 minutes while the ballot is still shut.
  const mins = Math.ceil(left / 60_000);
  const parts = [
    { n: Math.floor(mins / 1440), one: 'day', many: 'days', pad: false, className: 'bg-ink text-background' },
    { n: Math.floor(mins / 60) % 24, one: 'hr', many: 'hrs', pad: true, className: 'on-highlighter' },
    { n: mins % 60, one: 'min', many: 'min', pad: true, className: 'bg-pen-purple text-accent-foreground' },
  ].filter((p, i) => i > 0 || p.n > 0);
  const spoken = parts.map((p) => `${p.n} ${p.n === 1 ? p.one : p.many}`).join(' ');

  // Bring up the ballot without a rescan: once the countdown runs out, or when the fan comes
  // back to this tab later.
  // At 0 it keeps trying until the ballot arrives, in case a reload fails.
  useEffect(() => {
    if (left) return;
    void router.invalidate();
    const id = setInterval(() => void router.invalidate(), 5_000);
    return () => clearInterval(id);
  }, [left, router]);
  useEffect(() => {
    const back = () => {
      if (document.visibilityState === 'visible') void router.invalidate();
    };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [router]);

  return (
    <section className="border-b-2 border-ink corkboard">
      <div className="mx-auto max-w-xl px-4 py-10">
        <div
          className={cn('relative border-2 border-ink bg-card px-5 pt-6 shadow-[8px_8px_0_rgba(0,0,0,.45)]', tilts[2])}
        >
          <Pin className="-top-2 left-1/2 -translate-x-1/2" />
          <p className="text-sm font-black tracking-widest uppercase">
            {page.show.venue} • {formatWhen(localToDate(page.show.startsAt))}
          </p>
          <h1 className="mt-2 font-display text-4xl leading-none">{left ? 'Vote opens in' : 'Voting’s open!'}</h1>
          {left ? (
            <>
              <div role="timer" aria-label={`${spoken} until voting opens`} className="mt-4 flex gap-3">
                {parts.map((p) => (
                  <div
                    key={p.one}
                    className={cn(
                      'flex-1 border-2 border-ink pt-2 pb-1 text-center shadow-[3px_3px_0_var(--ink)]',
                      p.className,
                    )}
                  >
                    <span className="block font-display text-4xl leading-none tabular-nums">
                      {p.pad ? String(p.n).padStart(2, '0') : p.n}
                    </span>
                    <span className="text-xs font-black tracking-widest uppercase">{p.n === 1 ? p.one : p.many}</span>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-lg">
                Opens <span className="highlight">{formatWhen(opens)}</span>. Come back then and the songs will be right
                here.
              </p>
            </>
          ) : (
            <p className="mt-4 text-lg">Getting the songs…</p>
          )}
          <div aria-hidden className="-mx-5 mt-5 flex border-t-2 border-dashed border-ink/40">
            {TABS.map((on, i) => (
              <span
                key={i}
                className={cn(
                  'grid h-14 flex-1 rotate-180 place-items-center border-l-2 border-dashed border-ink/30 font-display text-xs [writing-mode:vertical-rl] last:border-l-0',
                  !on && 'invisible',
                )}
              >
                {formatTime(opens)}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// Doodles that burst out of the thanks sticker as it lands: where each flies to (px from the
// centre) and how it spins.
const BURST = [
  { kind: 'star', variant: 0, x: -150, y: -60, r: -40, color: 'text-highlighter' },
  { kind: 'heart', variant: 0, x: -110, y: 50, r: -25, color: 'text-marker-red' },
  { kind: 'star', variant: 1, x: -40, y: -80, r: 30, color: 'text-pen-purple' },
  { kind: 'heart', variant: 1, x: 30, y: 75, r: 20, color: 'text-pen-purple' },
  { kind: 'star', variant: 2, x: 90, y: -75, r: 45, color: 'text-marker-red' },
  { kind: 'heart', variant: 2, x: 140, y: -20, r: 25, color: 'text-highlighter' },
  { kind: 'star', variant: 0, x: 120, y: 60, r: -30, color: 'text-marker-orange' },
  { kind: 'star', variant: 1, x: -70, y: 85, r: 50, color: 'text-marker-orange' },
] as const;

// "Thanks for voting!" Right after a vote it gets slapped down onto the page, overshooting a
// little, and throws off a burst of doodles. Reduced motion just fades it in, no burst.
function Thanks({ celebrate }: { celebrate: boolean }) {
  const reduce = useReducedMotion();
  const play = celebrate && !reduce;
  const landFrom = reduce ? { opacity: 0 } : { opacity: 0, scale: 1.8, rotate: -12 };
  return (
    <div className="relative mb-8">
      <motion.div
        initial={celebrate ? landFrom : false}
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        transition={
          reduce ? { duration: 0.3 } : { type: 'spring', ...SPRING, damping: 16, opacity: { duration: 0.12 } }
        }
        role="status"
        className={cn(STICKER, 'on-highlighter', tilts[0])}
      >
        <p className="font-display text-3xl">Thanks for voting!</p>
      </motion.div>
      {play && (
        <div aria-hidden className="pointer-events-none absolute top-1/2 left-1/2">
          {BURST.map((d, i) => (
            <motion.span
              key={i}
              className={cn('absolute -top-4 -left-4 size-8', d.color)}
              initial={{ x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 }}
              animate={{ x: d.x, y: d.y, scale: [0, 1.2, 0.8], opacity: [1, 1, 0], rotate: d.r }}
              transition={{ duration: 0.9, delay: 0.18, ease: 'easeOut' }}
            >
              <Doodle kind={d.kind} variant={d.variant} className="size-full" />
            </motion.span>
          ))}
        </div>
      )}
    </div>
  );
}

type Turnstile = ReturnType<typeof useTurnstile>;

// The ballot fades out before the thanks lands, so the two never overlap. Only a fade: moving
// or scaling the ballot would pull its fixed countdown pill into the ballot box mid-fade.
function BallotOrThanks({
  page,
  from,
  turnstile,
  refresh,
}: {
  page: Page;
  from?: string;
  turnstile: Turnstile;
  refresh: () => Promise<void>;
}) {
  // The show voted for on this visit, so the celebration plays once, right after voting, and
  // not when a fan who already voted comes back or opens another show's page.
  const [votedShow, setVotedShow] = useState<string | null>(null);
  const celebrate = votedShow === page.show.id;
  const float = useFloat();
  if (page.state !== 'open') return null;

  return (
    <AnimatePresence mode="wait" initial={false}>
      {page.voted ? (
        <motion.div key="thanks">
          <Thanks celebrate={celebrate} />
          {page.hasShows && (
            // Rises in after the thanks has landed, so it doesn't steal the moment.
            <motion.div
              {...float}
              initial={celebrate ? float.initial : false}
              transition={{ ...float.transition, delay: 0.55 }}
              className={cn(STICKER, 'mb-8')}
            >
              <p className="mb-4 font-display text-2xl">Catch us next</p>
              <BandsintownWidget hideEventId={page.show.id} />
            </motion.div>
          )}
        </motion.div>
      ) : (
        <motion.div key="ballot" exit={{ opacity: 0 }} transition={{ duration: 0.2, ease: 'easeIn' }}>
          <Ballot
            page={page}
            from={from}
            turnstile={turnstile}
            refresh={refresh}
            onDone={async () => {
              setVotedShow(page.show.id);
              await refresh();
            }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Ballot({
  page,
  from,
  turnstile,
  refresh,
  onDone,
}: {
  page: Page;
  from?: string;
  turnstile: Turnstile;
  refresh: () => Promise<void>;
  onDone: () => Promise<void>;
}) {
  const [picked, setPick] = useState<number | null>(null);
  // The band can swap songs mid-vote; a pick that's no longer on the list is no pick.
  const pick = page.songs.some((s) => s.id === picked) ? picked : null;
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const left = useTimeLeft(page.closesAt, page.now);

  const send = async () => {
    if (pick === null) return;
    setSending(true);
    setError('');
    const res = await voteFn({ data: { eventId: page.show.id, songId: pick, token: turnstile.token, from } }).catch(
      () => null,
    );
    turnstile.reset();
    if (!res) {
      setSending(false);
      return setError("Couldn't send your vote. Try again.");
    }
    if (!res.ok) {
      setSending(false);
      setError(res.error);
      // The server answered, so a reload will too: fresh songs, in case the band changed the list.
      return void refresh();
    }
    // Keep the spinner going until the thanks is loaded, so there's no flash of the ballot.
    await onDone();
  };

  return (
    <section className="mb-10">
      <Countdown left={left} closesAt={page.closesAt} />
      <p className="mb-4 text-lg">
        One vote per phone. Voting closes <span className="highlight">{formatWhen(new Date(page.closesAt))}</span>.
      </p>
      <ul className="grid gap-3" role="radiogroup" aria-label="Songs">
        {page.songs.map((song) => {
          const on = pick === song.id;
          return (
            <li key={song.id}>
              <button
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setPick(song.id)}
                className={cn(
                  'flex w-full items-center gap-3 border-2 border-ink px-4 py-4 text-left font-display text-xl shadow-[3px_3px_0_var(--ink)] transition-transform active:translate-y-px',
                  on ? 'on-highlighter scale-[1.02]' : 'bg-card',
                )}
              >
                <span
                  className={cn(
                    'grid size-7 shrink-0 place-items-center rounded-full border-2 border-ink',
                    on && 'bg-ink text-highlighter',
                  )}
                >
                  {on && <Check className="size-4" strokeWidth={3} />}
                </span>
                {song.title}
              </button>
            </li>
          );
        })}
      </ul>
      <Button
        size="lg"
        className="mt-5 h-14 w-full text-xl"
        disabled={pick === null || !turnstile.token || sending || left === 0}
        onClick={send}
      >
        {sending ? (
          <>
            <LoaderCircleIcon aria-hidden className="size-5 animate-spin motion-reduce:animate-none" />
            Locking it in…
          </>
        ) : left === 0 ? (
          'Voting’s closed'
        ) : pick === null ? (
          'Tap a song'
        ) : !turnstile.token ? (
          'Checking you’re human…'
        ) : (
          'Lock in my vote'
        )}
      </Button>
      <ErrorLine text={error} alert />
    </section>
  );
}

// Milliseconds until `until`, ticking every second, stopping at 0. The first render uses the
// server's `now`, so the server-rendered HTML and the first client render match. Then it
// ticks on this device's clock, corrected by how far it is from the server's (in the demo:
// from the pretend time), so a phone with a wrong clock still counts to the real cutoff.
function useTimeLeft(until: string, now: string) {
  const end = Date.parse(until);
  const [left, setLeft] = useState(() => Math.max(0, end - Date.parse(now)));
  useEffect(() => {
    const offset = Date.parse(now) - Date.now();
    const tick = () => {
      const ms = Math.max(0, end - (Date.now() + offset));
      setLeft(ms);
      return ms;
    };
    if (!tick()) return;
    const id = setInterval(() => tick() || clearInterval(id), 1000);
    return () => clearInterval(id);
  }, [end, now]);
  return left;
}

const twoDigits = { minimumIntegerDigits: 2 } as const;

// Hovers at the bottom of the screen, so it takes no room from the songs.
function Countdown({ left, closesAt }: { left: number; closesAt: string }) {
  // Round up, so 00:00:00 only shows once voting has actually closed.
  const total = Math.ceil(left / 1000);
  const [h, m, s] = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60];
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center">
      <div
        role="timer"
        aria-label={left ? `${h} hours ${m} minutes ${s} seconds left to vote` : 'Voting closed'}
        title={`Voting closes ${formatWhen(new Date(closesAt))}`}
        className="pointer-events-auto flex items-center gap-2 overflow-hidden border-2 border-ink on-highlighter px-3 py-1.5 font-display shadow-[3px_3px_0_var(--ink)]"
      >
        {left ? (
          <>
            <span className="text-sm">Closes in</span>
            <span className="text-2xl tabular-nums">
              <NumberFlowGroup>
                <NumberFlow value={h} trend={-1} format={twoDigits} />
                <NumberFlow value={m} trend={-1} format={twoDigits} prefix=":" digits={{ 1: { max: 5 } }} />
                <NumberFlow value={s} trend={-1} format={twoDigits} prefix=":" digits={{ 1: { max: 5 } }} />
              </NumberFlowGroup>
            </span>
          </>
        ) : (
          <span className="text-xl">Time’s up!</span>
        )}
      </div>
    </div>
  );
}

function SuggestBox({ page, turnstile, onDone }: { page: Page; turnstile: Turnstile; onDone: () => void }) {
  const [text, setText] = useState('');
  const [editing, setEditing] = useState(!page.suggestion);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError('');
    const res = await suggestFn({ data: { eventId: page.show.id, text, token: turnstile.token } }).catch(() => ({
      ok: false as const,
      error: "Couldn't send that. Try again.",
    }));
    turnstile.reset();
    setSending(false);
    if (!res.ok) return setError(res.error);
    setText('');
    setEditing(false);
    onDone();
  };

  return (
    <section className={cn(STICKER, 'bg-card')}>
      {/* "The list" only means something while tonight's ballot is open. Before it opens or after
          the cutoff, fans haven't got a list in front of them, so just ask. */}
      <h2 className="font-display text-2xl">
        {page.state === 'open' ? 'Not on the list? Suggest a song' : 'What do you want to hear? Suggest a song'}
      </h2>
      {editing ? (
        <form onSubmit={send} className="mt-3 grid gap-3">
          {/* A suggestion is never a vote, so say plainly it won't be played at this show. */}
          <p className="text-base">
            No way we can learn it in time for this one, sorry! But tell us what you&apos;re dying to hear and it might
            turn up at a future show.
          </p>
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={MAX_SUGGESTION}
            placeholder="Song and band"
            aria-label="Song you want to hear"
            className="h-12 border-2 border-ink bg-card text-lg"
          />
          <Button type="submit" size="lg" variant="outline" disabled={!text.trim() || !turnstile.token || sending}>
            {sending ? 'Sending…' : 'Suggest it'}
          </Button>
          <ErrorLine text={error} alert />
        </form>
      ) : (
        <div className="mt-3">
          <p className="text-lg">
            Got it: <span className="highlight">{page.suggestion}</span>. We read every one.
          </p>
          <button type="button" className="mt-2 underline underline-offset-4" onClick={() => setEditing(true)}>
            Suggest a different song instead
          </button>
        </div>
      )}
    </section>
  );
}

// Vite dev only: jump the clock around the show to see each state.
function DemoBar({ page, onDone }: { page: Page; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const run = async (action: DemoAction) => {
    setBusy(true);
    await demoFn({ data: { eventId: page.show.id, action } });
    setBusy(false);
    onDone();
  };
  const moments = [
    ['early', 'Before it opens'],
    ['open', 'Voting open'],
    ['ending', '20 sec left'],
    ['closed', 'After cutoff'],
    ['over', 'Next day'],
  ] as const;
  // Folded into a small "Demo" tab in the bottom-left corner so it doesn't hide the page.
  return (
    <details className="group fixed bottom-4 left-3 z-50 max-w-[calc(100vw-5rem)] text-sm">
      <summary className="inline-block cursor-pointer list-none border-2 border-ink bg-card px-2 py-1 font-display shadow-[3px_3px_0_var(--ink)] group-open:hidden">
        Demo
      </summary>
      <div className="flex flex-col gap-2 border-2 border-ink on-highlighter p-3 shadow-[3px_3px_0_var(--ink)]">
        <p>
          <strong>Demo</strong> • pretend it’s {page.demoNow ? formatWhen(new Date(page.demoNow)) : 'now (real time)'} •
          state: <code>{page.state}</code>
        </p>
        <div className="flex flex-wrap gap-1.5">
          {moments.map(([action, label]) => (
            <Button key={action} size="sm" variant="outline" disabled={busy} onClick={() => run(action)}>
              {label}
            </Button>
          ))}
          <Button size="sm" variant="outline" disabled={busy} onClick={() => run('real')}>
            Real time
          </Button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" variant="outline" disabled={busy} onClick={() => run('clear')}>
            Forget my vote
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => run('crowd')}>
            Add 25 fake fans
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => run('reset')}>
            Start over
          </Button>
          <Link
            to="/backstage/$eventId"
            params={{ eventId: page.show.id }}
            className={buttonVariants({ size: 'sm', variant: 'outline' })}
          >
            Backstage →
          </Link>
          <Button size="sm" onClick={(e) => e.currentTarget.closest('details')?.removeAttribute('open')}>
            Hide
          </Button>
        </div>
      </div>
    </details>
  );
}
