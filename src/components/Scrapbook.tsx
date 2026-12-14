// Bits of the cut-and-paste scrapbook look: pins, pen doodles, polaroids.
import { cn } from 'cn';

import { Placeholder } from '@/components/Placeholder';
import { photoSrc, photoSrcSet } from '@/lib/photos';

export const tilts = ['-rotate-2', 'rotate-1', '-rotate-1', 'rotate-2', 'rotate-3', '-rotate-3'];

export function Pin({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'absolute z-10 size-5 rounded-full border-2 border-print-ink bg-marker-red shadow-[2px_3px_0_rgba(0,0,0,.35)]',
        className,
      )}
    />
  );
}

const doodles = {
  star: {
    viewBox: '0 0 24 24',
    d: 'M12 2.5l2.8 6.4 7 .7-5.3 4.6 1.6 6.9-6.1-3.7-6.2 3.6 1.7-6.8L2.3 9.5l7-.6z',
  },
  heart: {
    viewBox: '0 0 24 24',
    d: 'M12 20.5s-7.3-4.6-9.6-9.2C.8 7.7 3.4 4 7 4.3c2.3.2 3.9 1.8 5 3.6 1-1.9 2.8-3.6 5.1-3.6 3.6 0 6 3.7 4.4 7.2-2.3 4.6-9.5 9-9.5 9z',
  },
  arrow: { viewBox: '0 0 36 22', d: 'M2 19C8 6 20 3 33 8m-6-6 7 6-7 5' },
};

export function Doodle({ kind, className }: { kind: keyof typeof doodles; className?: string }) {
  return (
    <svg
      viewBox={doodles[kind].viewBox}
      aria-hidden
      className={cn('pointer-events-none fill-none stroke-current', className)}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={doodles[kind].d} />
    </svg>
  );
}

export function Polaroid({
  label,
  caption,
  photo,
  sizes,
  deferred,
  eager,
  className,
}: {
  /** The photo's alt text, or the placeholder's label when there's no `photo`. */
  label: string;
  caption: string;
  /** A photo id from the PHOTOS bucket (src/server/photos.ts). */
  photo?: string;
  /** How wide the polaroid is on screen, so the browser picks the right size. */
  sizes?: string;
  /** Hidden under other cards: a blank square now, the photo once it's near the top. */
  deferred?: boolean;
  /** On screen when the page opens, so the browser shouldn't wait to fetch it. */
  eager?: boolean;
  className?: string;
}) {
  return (
    <figure className={cn('border-2 border-ink bg-card p-3 pb-2 shadow-[5px_5px_0_var(--ink)]', className)}>
      {photo && deferred && <div className="aspect-square bg-muted" />}
      {photo && !deferred && (
        <img
          src={photoSrc(photo)}
          srcSet={photoSrcSet(photo)}
          sizes={sizes}
          width={800}
          height={800}
          alt={label}
          loading={eager ? 'eager' : 'lazy'}
          className="aspect-square w-full bg-muted object-cover"
        />
      )}
      {!photo && <Placeholder label={label} className="aspect-square rounded-none" />}
      <figcaption className="mt-2 text-center font-display text-lg">{caption}</figcaption>
    </figure>
  );
}
