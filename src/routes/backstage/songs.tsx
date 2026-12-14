// The band's song list: what can go on a ballot. Turning a song off keeps its old votes.
import { createFileRoute, useRouter } from '@tanstack/react-router';
import { cn } from 'cn';
import { useState } from 'react';

import { BackstagePage, noindex, PANEL } from '@/components/Backstage';
import { ErrorLine } from '@/components/ErrorLine';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { saveSongFn, songsFn } from '@/server/vote.functions';

export const Route = createFileRoute('/backstage/songs')({
  loader: () => songsFn(),
  head: () => noindex,
  component: Songs,
});

function Songs() {
  const songs = Route.useLoaderData();
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async (data: { title: string } | { id: number; active: boolean }) => {
    setBusy(true);
    setError('');
    const res = await saveSongFn({ data }).catch(() => ({ ok: false as const, error: "Couldn't save. Try again." }));
    setBusy(false);
    if (!res.ok) return setError(res.error);
    if ('title' in data) setTitle('');
    await router.invalidate();
  };

  return (
    <BackstagePage title="Song list" back>
      <form
        className="mb-6 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void save({ title });
        }}
      >
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a song"
          aria-label="Song title"
          className="h-10 border-2 border-ink bg-card"
        />
        <Button type="submit" disabled={busy || !title.trim()}>
          Add
        </Button>
      </form>
      <ErrorLine text={error} alert />
      <p className="mb-4">
        Songs switched <strong>on</strong> can go on a show’s ballot. Switch one <strong>off</strong> to stop offering
        it; its old votes stay.
      </p>
      {[true, false].map((active) => {
        const group = songs.filter((s) => !!s.active === active);
        if (!group.length) return null;
        return (
          <section key={String(active)} className="mb-6">
            <h2 className="mb-2 text-sm font-semibold tracking-wide uppercase">
              {active ? 'On' : 'Off'} ({group.length})
            </h2>
            <ul className={cn(PANEL, 'grid gap-1 p-2')}>
              {group.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={active}
                    disabled={busy}
                    onClick={() => save({ id: s.id, active: !active })}
                    className="flex w-full items-center gap-3 px-2 py-2 text-left disabled:opacity-60"
                  >
                    <span className={cn('flex-1', !active && 'text-muted-foreground')}>{s.title}</span>
                    <Switch on={active} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </BackstagePage>
  );
}

// Drawn switch with the word on it, so "on" and "off" can't be misread.
function Switch({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex h-8 w-16 shrink-0 items-center border-2 border-ink px-1 font-display text-xs',
        on ? 'flex-row-reverse on-highlighter' : 'bg-muted',
      )}
    >
      <span className="size-5 border-2 border-ink bg-card" />
      <span className="flex-1 text-center">{on ? 'On' : 'Off'}</span>
    </span>
  );
}
