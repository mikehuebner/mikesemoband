// Backstage → Videos: the YouTube videos on the home page, first one first.
import { createFileRoute } from '@tanstack/react-router';
import { cn } from 'cn';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useState } from 'react';

import { BackstagePage, Field, noindex, PANEL, useSave } from '@/components/Backstage';
import { ErrorLine } from '@/components/ErrorLine';
import { Button } from '@/components/ui/button';
import { thumbnailUrl, watchUrl, youtubeId } from '@/lib/videos';
import type { Video } from '@/server/videos';
import { saveVideoFn, videosFn, type VideoChange } from '@/server/videos.functions';

export const Route = createFileRoute('/backstage/videos')({
  loader: () => videosFn(),
  head: () => noindex,
  component: Videos,
});

type Save = ReturnType<typeof useSave>;

function Videos() {
  const videos = Route.useLoaderData();
  const saver = useSave();

  return (
    <BackstagePage tab="videos">
      <p className="mb-4">
        The videos next to the shows on the home page, first one first. Paste any YouTube link: a video, a Short or a
        livestream.
      </p>
      <div className="mb-4 grid gap-1">
        <ErrorLine text={saver.error} alert />
      </div>
      <ol className="grid gap-4">
        {videos.map((video, i) => (
          <VideoCard key={video.id} video={video} index={i} last={i === videos.length - 1} saver={saver} />
        ))}
      </ol>
      <AddVideo saver={saver} />
    </BackstagePage>
  );
}

function VideoCard({ video, index, last, saver }: { video: Video; index: number; last: boolean; saver: Save }) {
  const saved = watchUrl(video.youtubeId);
  const [link, setLink] = useState(saved);
  const [caption, setCaption] = useState(video.caption);
  // By id, since a saved share link comes back as a watch link.
  const changed = youtubeId(link) !== video.youtubeId || caption.trim() !== video.caption;
  const { busy, save } = saver;
  const send = (data: VideoChange) => save(() => saveVideoFn({ data }));
  const name = video.caption || 'this video';

  return (
    <li className={cn(PANEL, 'grid gap-3 sm:grid-cols-[12rem_1fr]')}>
      <a href={saved} target="_blank" rel="noreferrer" className="block">
        <img
          src={thumbnailUrl(video.youtubeId)}
          alt={`Watch ${name} on YouTube`}
          width={480}
          height={360}
          loading="lazy"
          className="aspect-video w-full bg-muted object-cover"
        />
      </a>
      <form
        className="grid content-start gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (link.trim()) void send({ id: video.id, link, caption });
        }}
      >
        <Field label="YouTube link" value={link} required inputMode="url" onChange={(e) => setLink(e.target.value)} />
        <Field
          label="Caption"
          value={caption}
          maxLength={60}
          placeholder="e.g. louder."
          onChange={(e) => setCaption(e.target.value)}
        />
        {changed && (
          <Button type="submit" size="lg" disabled={busy || !link.trim()} className="justify-self-start">
            Save
          </Button>
        )}
      </form>
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <Button
          variant="outline"
          size="icon-lg"
          aria-label={`Move ${name} up`}
          disabled={busy || index === 0}
          onClick={() => send({ id: video.id, move: -1 })}
        >
          <ArrowUp />
        </Button>
        <Button
          variant="outline"
          size="icon-lg"
          aria-label={`Move ${name} down`}
          disabled={busy || last}
          onClick={() => send({ id: video.id, move: 1 })}
        >
          <ArrowDown />
        </Button>
        <Button
          variant="outline"
          size="lg"
          disabled={busy}
          className="ml-auto"
          onClick={() => {
            if (window.confirm(`Take ${name} off the site?`)) void send({ id: video.id, remove: true });
          }}
        >
          Remove
        </Button>
      </div>
    </li>
  );
}

function AddVideo({ saver }: { saver: Save }) {
  const [link, setLink] = useState('');
  const [caption, setCaption] = useState('');
  return (
    <form
      className={cn(PANEL, 'mt-8 grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end')}
      onSubmit={async (e) => {
        e.preventDefault();
        if (await saver.save(() => saveVideoFn({ data: { link, caption } }))) {
          setLink('');
          setCaption('');
        }
      }}
    >
      <h2 className="text-sm font-semibold tracking-wide uppercase sm:col-span-3">Add a video</h2>
      <Field
        label="YouTube link"
        value={link}
        required
        inputMode="url"
        placeholder="https://youtu.be/…"
        onChange={(e) => setLink(e.target.value)}
      />
      <Field
        label="Caption"
        value={caption}
        maxLength={60}
        placeholder="e.g. loud."
        onChange={(e) => setCaption(e.target.value)}
      />
      <Button type="submit" size="lg" disabled={saver.busy || !link.trim()} className="justify-self-start">
        Add
      </Button>
    </form>
  );
}
