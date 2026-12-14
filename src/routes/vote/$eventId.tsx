import NumberFlow, { NumberFlowGroup } from '@number-flow/react';
// What a fan sees after scanning the QR: vote for one of tonight's songs, or suggest one.
// No results here, and nothing refreshes on its own.
import { createFileRoute, Link, notFound, useRouter } from '@tanstack/react-router';
import { cn } from 'cn';
import { Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { BandsintownWidget } from '@/components/BandsintownWidget';
import { ErrorLine } from '@/components/ErrorLine';
import { tilts } from '@/components/Scrapbook';
import { SectionHeading } from '@/components/SectionHeading';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { site } from '@/lib/site';
import { useTheme } from '@/lib/theme';
import { useTurnstile } from '@/lib/turnstile';
import { formatWhen, localToDate, MAX_SUGGESTION, TURNSTILE_VOTE } from '@/lib/vote';
import { demoFn, fanPageFn, suggestFn, voteFn, type DemoAction } from '@/server/vote.functions';

export const Route = createFileRoute('/vote/$eventId')({
  validateSearch: (s: Record<string, unknown>): { from?: string } =>
    typeof s.from === 'string' ? { from: s.from.slice(0, 32) } : {},
  loaderDeps: ({ search }) => search,
  loader: async ({ params, deps }) => {
    const page = await fanPageFn({ data: { eventId: params.eventId, from: deps.from } });
    if (!page) throw notFound();
    return page;
  },
  head: () => ({ meta: [{ title: `Pick the song • ${site.name}` }, { name: 'robots', content: 'noindex' }] }),
  component: VotePage,
  notFoundComponent: () => (
    <main className="flex-1 paper">
      <div className="mx-auto max-w-xl px-4 py-12">
        <SectionHeading>Show not found</SectionHeading>
        <Link to="/vote" className={buttonVariants({ size: 'lg' })}>
          Go to tonight’s vote
        </Link>
      </div>
    </main>
  ),
});

type Page = NonNullable<Awaited<ReturnType<typeof fanPageFn>>>;
const STICKER = 'border-2 border-ink bg-card p-5 shadow-[4px_4px_0_var(--ink)]';

function VotePage() {
  const page = Route.useLoaderData();
  const { from } = Route.useSearch();
  const router = useRouter();
  const { show, state } = page;
  const needsVote = state === 'open' && !page.voted;

  // One widget for the page; a vote or a suggestion spends its token and it mints a new one.
  const box = useRef<HTMLDivElement>(null);
  const turnstile = useTurnstile(box, { enabled: state !== 'over', theme: useTheme(), action: TURNSTILE_VOTE });
  const refresh = () => router.invalidate();

  return (
    <main className="flex-1 paper pb-24">
      <div className="mx-auto max-w-xl px-4 py-10">
        <p className="mb-2 font-display text-lg">
          {show.venue} • {formatWhen(localToDate(show.startsAt))}
        </p>
        <SectionHeading className="mb-6">Pick the song we play</SectionHeading>

        {state === 'early' && (
          <div className={cn(STICKER, 'mb-8', tilts[1])}>
            <p className="font-display text-2xl">Voting isn’t open yet.</p>
            <p className="mt-2 text-lg">
              Opens <span className="highlight">{formatWhen(new Date(page.opensAt))}</span>. Scan again then!
            </p>
          </div>
        )}

        {needsVote && <Ballot page={page} from={from} turnstile={turnstile} onDone={refresh} />}

        {state === 'open' && page.voted && (
          <>
            <div className={cn(STICKER, 'on-highlighter mb-8', tilts[0])}>
              <p className="font-display text-3xl">Thanks for voting!</p>
            </div>
            {page.hasShows && (
              <div className={cn(STICKER, 'mb-8')}>
                <p className="mb-4 font-display text-2xl">Catch us next</p>
                <BandsintownWidget hideEventId={show.id} />
              </div>
            )}
          </>
        )}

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

type Turnstile = ReturnType<typeof useTurnstile>;

function Ballot({
  page,
  from,
  turnstile,
  onDone,
}: {
  page: Page;
  from?: string;
  turnstile: Turnstile;
  onDone: () => void;
}) {
  const [pick, setPick] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const left = useTimeLeft(page.closesAt, page.now);

  const send = async () => {
    if (pick === null) return;
    setSending(true);
    setError('');
    const res = await voteFn({ data: { eventId: page.show.id, songId: pick, token: turnstile.token, from } }).catch(
      () => ({ ok: false as const, error: "Couldn't send your vote. Try again." }),
    );
    turnstile.reset();
    setSending(false);
    if (!res.ok) return setError(res.error);
    onDone();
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
        {sending
          ? 'Sending…'
          : left === 0
            ? 'Voting’s closed'
            : pick === null
              ? 'Tap a song'
              : !turnstile.token
                ? 'Checking you’re human…'
                : 'Lock in my vote'}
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
    ['early', 'Day before'],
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
