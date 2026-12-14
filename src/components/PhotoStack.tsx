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
// Only the top few load, plus the bottom one for swiping back; the rest load as they come up.
const LOADED = 3;
// How far a trackpad swipe goes sideways before it flips, and how long the trackpad has to go
// quiet before the next swipe counts. One swipe sends a burst of wheel events that keeps
// coming while it coasts, and that should flip just once.
const SWIPE_PX = 40;
const SWIPE_QUIET_MS = 200;

// Alt text falls back to the caption, so a photo nobody described still says something.
const label = (photo: Photo) => photo.alt || photo.caption || 'The band playing live';

export function PhotoStack({ photos }: { photos: Photo[] }) {
  const count = photos.length;
  const [top, setTop] = useState(0);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState({ hover: false, focus: false });
  const cards = useRef<(HTMLLIElement | null)[]>([]);
  const busy = useRef(false);
  const list = useRef<HTMLUListElement>(null);
  const swipe = useRef({ dx: 0, done: false, quiet: 0 });
  const running = count > 1 && !paused && !held.hover && !held.focus;

  // Forward tosses the top card aside and slides it back in at the bottom. Back does the
  // reverse: pulls the bottom card out to the side and slides it in on top.
  async function flip(by: 1 | -1) {
    const after = (top + by + count) % count;
    const card = cards.current[by === 1 ? top : after];
    const oldTop = cards.current[top];
    if (busy.current || !card || !oldTop) return;
    busy.current = true;
    // The old top card goes inert (and some browsers blur it then), so note focus
    // first and carry it over to the new top card.
    const hadFocus = oldTop.contains(document.activeElement);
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
      // Restack the pile while it's off to the side, then slide it home.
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
  const next = () => flip(1);

  // Two-finger sideways swipes on a trackpad: left for the next photo, right for the last one.
  // Up and down still scroll the page. Not a React onWheel, which can't stop the browser
  // reading the swipe as Back or Forward.
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      const s = swipe.current;
      clearTimeout(s.quiet);
      s.quiet = window.setTimeout(() => {
        s.dx = 0;
        s.done = false;
      }, SWIPE_QUIET_MS);
      if (s.done) return;
      s.dx += e.deltaX;
      if (Math.abs(s.dx) < SWIPE_PX) return;
      s.done = true;
      void flip(s.dx > 0 ? 1 : -1);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  });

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
        placeholder={photo.placeholder}
        sizes={SIZES}
        priority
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
        ref={list}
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
                placeholder={photo.placeholder}
                sizes={SIZES}
                deferred={depth >= LOADED && depth !== count - 1}
                eager
                // The first photo is on top when the page opens. The next two are already
                // loading underneath, so a flip never waits.
                priority={i === 0}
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
