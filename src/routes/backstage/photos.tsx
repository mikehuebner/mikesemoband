// Backstage → Photos: the pile at the top of the home page, and the trash. Changes show on the
// site at the next page load. Removed photos (including old member photos) wait in the trash.
import { createFileRoute } from '@tanstack/react-router';
import { cn } from 'cn';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useState } from 'react';

import { BackstagePage, Field, noindex, PANEL, useSave } from '@/components/Backstage';
import { ErrorLine } from '@/components/ErrorLine';
import { PhotoPicker, uploadPhotos } from '@/components/PhotoPicker';
import { Button } from '@/components/ui/button';
import { photoSrc, purgeDate, TRASH_DAYS } from '@/lib/photos';
import { TIME_ZONE } from '@/lib/vote';
import type { Photo, Removed } from '@/server/photos';
import { photosFn, savePhotoFn, type PhotoChange } from '@/server/photos.functions';

export const Route = createFileRoute('/backstage/photos')({
  loader: () => photosFn(),
  head: () => noindex,
  component: Photos,
});

type Save = ReturnType<typeof useSave>;

function Photos() {
  const { photos, removed } = Route.useLoaderData();
  const saver = useSave();

  return (
    <BackstagePage tab="photos">
      <p className="mb-4">
        The pile of photos at the top of the home page, top one first. Changes show on the site straight away.
      </p>
      <PhotoPicker multiple disabled={saver.busy} onPick={(files) => saver.save(() => uploadPhotos(files))}>
        {saver.busy ? 'Saving…' : 'Add photos'}
      </PhotoPicker>
      <div className="mt-4 grid gap-1">
        <ErrorLine text={saver.error} alert />
      </div>
      {photos.length ? (
        <ol className="mt-4 grid gap-4">
          {photos.map((photo, i) => (
            <PhotoCard key={photo.id} photo={photo} index={i} last={i === photos.length - 1} saver={saver} />
          ))}
        </ol>
      ) : (
        <p className="mt-4 text-muted-foreground">
          No photos yet. The home page shows a blank polaroid until you add one.
        </p>
      )}
      <Trash removed={removed} saver={saver} />
    </BackstagePage>
  );
}

function PhotoCard({ photo, index, last, saver }: { photo: Photo; index: number; last: boolean; saver: Save }) {
  const [caption, setCaption] = useState(photo.caption);
  const [alt, setAlt] = useState(photo.alt);
  const changed = caption.trim() !== photo.caption || alt.trim() !== photo.alt;
  const { busy, save } = saver;
  const send = (data: PhotoChange) => save(() => savePhotoFn({ data }));

  return (
    <li className={cn(PANEL, 'grid grid-cols-[6rem_1fr] gap-3 sm:grid-cols-[9rem_1fr]')}>
      <div>
        <img
          src={photoSrc(photo.id, 400)}
          alt=""
          width={400}
          height={400}
          className="aspect-square w-full bg-muted object-cover"
        />
        <div className="mt-1 text-center text-sm text-muted-foreground">{index === 0 ? 'On top' : `#${index + 1}`}</div>
      </div>
      <form
        className="grid content-start gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send({ id: photo.id, caption, alt });
        }}
      >
        <Field
          label="Caption (written on the polaroid)"
          value={caption}
          maxLength={60}
          onChange={(e) => setCaption(e.target.value)}
        />
        <Field
          label="What’s in it (for people who can’t see it)"
          value={alt}
          maxLength={200}
          placeholder="e.g. Jess singing at the Tractor"
          onChange={(e) => setAlt(e.target.value)}
        />
        {changed && (
          <Button type="submit" size="lg" disabled={busy} className="justify-self-start">
            Save
          </Button>
        )}
      </form>
      <div className="col-span-2 flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="icon-lg"
          aria-label={`Move photo ${index + 1} up`}
          disabled={busy || index === 0}
          onClick={() => send({ id: photo.id, move: -1 })}
        >
          <ArrowUp />
        </Button>
        <Button
          variant="outline"
          size="icon-lg"
          aria-label={`Move photo ${index + 1} down`}
          disabled={busy || last}
          onClick={() => send({ id: photo.id, move: 1 })}
        >
          <ArrowDown />
        </Button>
        <Button
          variant="outline"
          size="lg"
          disabled={busy}
          className="ml-auto"
          onClick={() => send({ id: photo.id, remove: true })}
        >
          Remove
        </Button>
      </div>
    </li>
  );
}

function Trash({ removed, saver }: { removed: Removed[]; saver: Save }) {
  if (!removed.length) return null;
  return (
    <section className="mt-10">
      <h2 className="mb-1 text-sm font-semibold tracking-wide uppercase">Trash ({removed.length})</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        Removed photos stay here for {TRASH_DAYS} days, then they’re deleted for good. Restoring a member’s old photo
        makes it their photo again.
      </p>
      <ul className={cn(PANEL, 'grid gap-2 p-2')}>
        {removed.map((photo) => (
          <li key={photo.id} className="flex items-center gap-3">
            <img
              src={photoSrc(photo.id, 400)}
              alt=""
              width={400}
              height={400}
              className="size-14 bg-muted object-cover"
            />
            <span className="min-w-0 flex-1 text-sm">
              <span className="block truncate">{photo.caption || 'No caption'}</span>
              <span className="text-muted-foreground">
                Gone for good{' '}
                {purgeDate(photo.removedAt).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  timeZone: TIME_ZONE,
                })}
              </span>
            </span>
            <Button
              variant="outline"
              size="lg"
              disabled={saver.busy}
              onClick={() => saver.save(() => savePhotoFn({ data: { id: photo.id, restore: true } }))}
            >
              Restore
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
