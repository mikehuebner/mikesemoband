// The hero's pile of polaroids. Every few seconds the top photo is tossed aside and
// slides back in at the bottom of the pile; tapping the pile does the same. It holds
// still while hovered or focused, has a pause button (anything that moves by itself
// for over 5 seconds needs one), and never moves by itself with reduced motion on.
import { cn } from 'cn';
import { PauseIcon, PlayIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { Polaroid, tilts } from '@/components/Scrapbook';
import { Button } from '@/components/ui/button';
import { reducedMotion } from '@/lib/motion';
import type { Photo } from '@/server/photos';

const HOLD_MS = 5000;
// Where the top photo lands when tossed. `transform` stacks on top of the card's
// Tailwind tilt (the `rotate` property), so the tilt survives the toss.
const TOSSED = 'translate(70%, -6%) rotate(14deg)';
const SIZES = '(min-width: 640px) 384px, 90vw';
// Cards stacked in one spot all count as on screen, so lazy loading can't hold any back.
// Only the top few load; the rest load as they come up.
const LOADED = 3;

// Alt text falls back to the caption, so a photo nobody described still says something.
const label = (photo: Photo) => photo.alt || photo.caption || 'The band playing live';

export function PhotoStack({ photos }: { photos: Photo[] }) {
  const count = photos.length;
  const [top, setTop] = useState(0);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState({ hover: false, focus: false });
  const cards = useRef<(HTMLLIElement | null)[]>([]);
  const busy = useRef(false);
  const running = count > 1 && !paused && !held.hover && !held.focus;

  async function next() {
    const card = cards.current[top];
    if (busy.current || !card) return;
    busy.current = true;
    const after = (top + 1) % count;
    // The old top card goes inert (and some browsers blur it then), so note focus
    // first and carry it over to the new top card.
    const hadFocus = card.contains(document.activeElement);
    const refocus = () => {
      if (hadFocus) cards.current[after]?.querySelector('button')?.focus();
    };
    if (reducedMotion()) {
      flushSync(() => setTop(after));
      refocus();
    } else {
      const out = card.animate([{ transform: 'none' }, { transform: TOSSED }], {
        duration: 280,
        easing: 'cubic-bezier(.4,0,1,1)',
        fill: 'forwards',
      });
      await out.finished;
      // Drop it to the bottom of the pile while it's off to the side, then slide it home.
      flushSync(() => setTop(after));
      refocus();
      const back = card.animate([{ transform: TOSSED }, { transform: 'none' }], {
        duration: 420,
        easing: 'cubic-bezier(.2,.9,.3,1.15)',
      });
      out.cancel();
      await back.finished;
    }
    busy.current = false;
  }

  // Restarts after every flip, so a tap gets a full turn before the next one.
  useEffect(() => {
    if (!running || reducedMotion()) return;
    const id = setTimeout(next, HOLD_MS);
    return () => clearTimeout(id);
  });

  if (count === 0) return <Polaroid label="Live band photo" caption="photos coming soon" className="rotate-3" />;
  if (count === 1) {
    const [photo] = photos;
    return (
      <Polaroid
        label={label(photo)}
        caption={photo.caption}
        photo={photo.id}
        sizes={SIZES}
        eager
        className="rotate-3"
      />
    );
  }

  return (
    <div role="region" aria-roledescription="carousel" aria-label="Photos of the band" className="isolate">
      {/* Holds on the photos only, so pressing Play while pointing at it starts right away.
          Mouse only: a tap's pointerleave can't be counted on. Keyboard focus only: a
          mouse click leaves the photo focused, and the pile should keep going. */}
      <ul
        aria-live={running ? 'off' : 'polite'}
        className="grid"
        onPointerEnter={(e) => e.pointerType === 'mouse' && setHeld((h) => ({ ...h, hover: true }))}
        onPointerLeave={() => setHeld((h) => ({ ...h, hover: false }))}
        onFocus={(e) => setHeld((h) => ({ ...h, focus: e.target.matches(':focus-visible') }))}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setHeld((h) => ({ ...h, focus: false }));
        }}
      >
        {photos.map((photo, i) => {
          const depth = (i - top + count) % count;
          return (
            <li
              key={i}
              ref={(el) => {
                cards.current[i] = el;
              }}
              aria-hidden={depth > 0}
              inert={depth > 0}
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${count}`}
              // Offset so the first photo keeps the hero's old rotate-3 tilt.
              className={cn('relative', tilts[(i + 4) % tilts.length])}
              style={{ gridArea: '1 / 1', zIndex: count - depth }}
            >
              <Polaroid
                label={label(photo)}
                caption={photo.caption}
                photo={photo.id}
                sizes={SIZES}
                deferred={depth >= LOADED}
                eager
              />
              {/* Laid over the photo rather than wrapping it, so the caption still reads as a caption. */}
              <button
                type="button"
                aria-label="Next photo"
                onClick={next}
                className="absolute inset-0 cursor-pointer outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              />
            </li>
          );
        })}
      </ul>
      <Button
        variant="outline"
        size="icon"
        aria-label={paused ? 'Play photos' : 'Pause photos'}
        onClick={() => setPaused(!paused)}
        className="mt-5 motion-reduce:hidden"
      >
        {paused ? <PlayIcon /> : <PauseIcon />}
      </Button>
    </div>
  );
}
