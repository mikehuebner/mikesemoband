// Backstage → Songs: what can go on a ballot or a setlist. Turning a song off keeps its old votes.
import { createFileRoute, useRouter } from '@tanstack/react-router';
import { cn } from 'cn';
import { useState } from 'react';

import { BackstagePage, noindex, PANEL } from '@/components/Backstage';
import { ErrorLine } from '@/components/ErrorLine';
import { SwitchRow } from '@/components/SwitchRow';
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
    <BackstagePage tab="songs">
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
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <p>
          Songs switched on can go on a show’s ballot or setlist. Switch one off to stop offering it; its old votes
          stay.
        </p>
        <span className="shrink-0 font-display text-lg">
          {songs.filter((s) => s.active).length} of {songs.length} on
        </span>
      </div>
      {/* One list in a fixed order, so a row stays under your thumb after you flip it. */}
      {songs.length > 0 && (
        <ul className={cn(PANEL, 'grid gap-1 p-2')}>
          {songs.map((s) => (
            <li key={s.id}>
              <SwitchRow on={!!s.active} disabled={busy} onClick={() => save({ id: s.id, active: !s.active })}>
                {s.title}
              </SwitchRow>
            </li>
          ))}
        </ul>
      )}
    </BackstagePage>
  );
}
