// Bits of the cut-and-paste scrapbook look: pins, pen doodles, polaroids.
import { cn } from 'cn';
import type { SyntheticEvent } from 'react';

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

// The stars and hearts are drawn from the gig posters and match src/assets/doodles/*.svg,
// so keep the two in sync. Here they take the text colour instead of the poster's inks.
export type DoodleVariant = 0 | 1 | 2;

// Each star is one unbroken pen stroke.
const stars = [
  { d: 'M52 10Q40 48 24 88Q58 60 90 40Q50 42 10 38Q44 62 76 90Q62 50 47 6', width: 8.5 },
  { d: 'M46 12Q38 52 20 86Q54 58 88 44Q52 40 12 42Q48 60 80 86Q64 48 44 6', width: 6.5 },
  { d: 'M55 8Q44 50 22 84Q50 62 86 34Q48 44 14 46Q50 62 82 88Q66 50 52 14Q46 46 26 80', width: 6.5 },
];

// Each heart is a solid marker rim with a paler centre, set off toward the top right.
const hearts = [
  {
    rim: 'M52 22C46 8 18 6 12 26C6 46 22 62 34 72C38 78 40 88 42 96C50 84 60 74 72 62C86 48 92 30 86 16C80 4 58 6 52 22Z',
    centre:
      'M53.6 25C48.8 13.8 26.4 12.2 21.6 28.2C16.8 44.2 29.6 57 39.2 65C42.4 69.8 44 77.8 45.6 84.2C52 74.6 60 66.6 69.6 57C80.8 45.8 85.6 31.4 80.8 20.2C76 10.6 58.4 12.2 53.6 25Z',
  },
  {
    rim: 'M50 22C42 10 16 12 16 34C16 54 30 64 36 96C46 72 74 62 82 38C88 18 62 8 50 22Z',
    centre:
      'M52 25.8C45.8 16.5 25.5 18 25.5 35.2C25.5 50.8 36.4 58.6 41.1 83.6C48.9 64.8 70.7 57 77 38.3C81.6 22.7 61.4 14.9 52 25.8Z',
  },
  {
    rim: 'M54 24C46 8 18 14 18 40C18 58 26 70 24 98C40 78 70 66 80 42C90 18 66 6 54 24Z',
    centre:
      'M55 28.3C49 16.1 27.7 20.7 27.7 40.4C27.7 54.1 33.8 63.2 32.2 84.5C44.4 69.3 67.2 60.2 74.8 42C82.4 23.7 64.2 14.6 55 28.3Z',
  },
];

// Inline style so a fill class on the <svg> can't flatten the two tones.
const heartCentre = { fill: 'color-mix(in oklab, currentColor 40%, white)' };

// The logo's ink boil (src/assets/logo-animated.svg): noise that reseeds eight times a second,
// so the pen lines never sit still. Rendered once per page, and stars and hearts point at it by
// id. It sits on the <svg> box, so the wobble is the same few pixels at any doodle size.
const boil = 'motion-safe:[filter:url(#doodle-boil)]';

export function DoodleBoil() {
  return (
    // Not display:none, which would stop browsers rendering the filter.
    <svg aria-hidden className="absolute size-0">
      <filter id="doodle-boil" x="-20%" y="-20%" width="140%" height="140%">
        <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves={1} seed={1}>
          <animate attributeName="seed" values="1;2;3;4" dur=".5s" calcMode="discrete" repeatCount="indefinite" />
        </feTurbulence>
        <feDisplacementMap in="SourceGraphic" scale={3} />
      </filter>
    </svg>
  );
}

type DoodleProps = { className?: string } & (
  | { kind: 'arrow' }
  /** `variant` picks which of the three hand-drawn stars or hearts. */
  | { kind: 'star' | 'heart'; variant?: DoodleVariant; /** Skip the boil. */ still?: boolean }
);

export function Doodle(props: DoodleProps) {
  const { className } = props;
  if (props.kind === 'heart') {
    const heart = hearts[props.variant ?? 0];
    return (
      <svg viewBox="0 0 100 100" aria-hidden className={cn('pointer-events-none', !props.still && boil, className)}>
        <path d={heart.rim} style={{ fill: 'currentColor' }} />
        <path d={heart.centre} style={heartCentre} />
      </svg>
    );
  }
  const line =
    props.kind === 'star'
      ? { viewBox: '0 0 100 100', ...stars[props.variant ?? 0] }
      : { viewBox: '0 0 36 22', d: 'M2 19C8 6 20 3 33 8m-6-6 7 6-7 5', width: 2 };
  return (
    <svg
      viewBox={line.viewBox}
      aria-hidden
      className={cn(
        'pointer-events-none fill-none stroke-current',
        props.kind === 'star' && !props.still && boil,
        className,
      )}
      strokeWidth={line.width}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={line.d} />
    </svg>
  );
}

// Rendered on the server, a photo may arrive before React takes over, and then it just shows.
// One still loading by then, or added later, is hidden over its placeholder until it arrives,
// then fades in.
function hideUntilLoaded(img: HTMLImageElement | null) {
  if (img && !img.complete) img.dataset.pending = '';
}
// On error too, so the browser's broken-image box and alt text show.
function reveal(e: SyntheticEvent<HTMLImageElement>) {
  delete e.currentTarget.dataset.pending;
}

export function Polaroid({
  label,
  caption,
  photo,
  placeholder,
  sizes,
  deferred,
  eager,
  priority,
  className,
}: {
  /** The photo's alt text, or the placeholder's label when there's no `photo`. */
  label: string;
  caption: string;
  /** A photo id from the PHOTOS bucket (src/server/photos.ts). */
  photo?: string;
  /** The photo's tiny data: URL, shown blurred while the photo loads. */
  placeholder?: string | null;
  /** How wide the polaroid is on screen, so the browser picks the right size. */
  sizes?: string;
  /** Hidden under other cards: just the placeholder now, the photo once it's near the top. */
  deferred?: boolean;
  /** Fetch now instead of when it's scrolled near. */
  eager?: boolean;
  /** The main photo on screen when the page opens: fetched first. React's server render also
   * preloads it from the page's <head>. */
  priority?: boolean;
  className?: string;
}) {
  return (
    <figure className={cn('border-2 border-ink bg-card p-3 pb-2 shadow-[5px_5px_0_var(--ink)]', className)}>
      {photo && (
        <div className="relative aspect-square overflow-hidden bg-muted">
          {/* Scaled up so the blur doesn't fade out at the edges. */}
          {placeholder && <img src={placeholder} alt="" className="absolute inset-0 size-full scale-125 blur-xl" />}
          {!deferred && (
            <img
              ref={hideUntilLoaded}
              onLoad={reveal}
              onError={reveal}
              src={photoSrc(photo)}
              srcSet={photoSrcSet(photo)}
              sizes={sizes}
              width={800}
              height={800}
              alt={label}
              loading={eager || priority ? 'eager' : 'lazy'}
              fetchPriority={priority ? 'high' : undefined}
              className="relative size-full object-cover transition-opacity duration-300 data-pending:opacity-0 data-pending:transition-none motion-reduce:transition-none"
            />
          )}
        </div>
      )}
      {!photo && <Placeholder label={label} className="aspect-square rounded-none" />}
      <figcaption className="mt-2 text-center font-display text-lg">{caption}</figcaption>
    </figure>
  );
}
