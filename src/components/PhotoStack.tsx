// The hero's pile of polaroids. Every few seconds the top photo is tossed aside and
// slides back in at the bottom of the pile; tapping the pile does the same, and dragging or
// swiping it moves the card with the finger. It holds still while hovered or focused, has a
// pause button (anything that moves by itself for over 5 seconds needs one), and never moves
// by itself with reduced motion on.
import { cn } from 'cn';
import { PauseIcon, PlayIcon } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { flushSync } from 'react-dom';

import { Polaroid, tilts } from '@/components/Scrapbook';
import { Button } from '@/components/ui/button';
import { reducedMotion } from '@/lib/motion';
import type { Photo } from '@/server/photos';

const HOLD_MS = 5000;
// Where a card sits when pulled `p` of the way out of the pile: 1 is fully out to the right,
// -1 to the left, 0 at home. `transform` stacks on top of the card's Tailwind tilt (the `rotate`
// property), so the tilt survives the toss.
const pulled = (p: number) => `translate(${70 * p}%, ${-6 * Math.abs(p)}%) rotate(${14 * p}deg)`;
// Fully out is 70% of the card's width, so a drag of that many pixels is p = 1.
const REACH = 0.7;
const SIZES = '(min-width: 640px) 384px, 90vw';
// Cards stacked in one spot all count as on screen, so lazy loading can't hold any back.
// Only the top few load, plus the bottom one for swiping back; the rest load as they come up.
const LOADED = 3;
// A drag let go of past this much of the way out flips; short of it, the card springs home.
const KEEP = 0.3;
// A trackpad never says when the fingers lift, so a swipe this far out flips right away
// rather than waiting for the quiet that ends it.
const TRACKPAD_TOSS = 0.5;
// A quick flick flips however short it was, in px per ms.
const FLING = 0.4;
// How far a finger moves before it counts as a drag rather than a tap, and which way.
const DRAG_START_PX = 8;
// While a flip is still animating, a swipe can't grab a card, so it just asks for the next
// flip once it has gone this far sideways.
const SWIPE_PX = 24;
// A swipe flips once, but its wheel events keep coming while it coasts. After this long
// with no events, the next one is a new swipe.
const SWIPE_QUIET_MS = 150;
// A flip asked for mid-flip waits its turn, and the running one speeds up to make room.
const HURRY = 2.5;

// Alt text falls back to the caption, so a photo nobody described still says something.
const label = (photo: Photo) => photo.alt || photo.caption || 'The band playing live';

export function PhotoStack({ photos }: { photos: Photo[] }) {
  const count = photos.length;
  const [top, setTop] = useState(0);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState({ hover: false, focus: false });
  const cards = useRef<(HTMLLIElement | null)[]>([]);
  const busy = useRef(false);
  // `top` as of the latest flip, for flips that run after an await, when `top` is stale.
  const shown = useRef(0);
  const queued = useRef<{ by: 1 | -1; side: 1 | -1 } | null>(null);
  const playing = useRef<Animation | null>(null);
  const list = useRef<HTMLUListElement>(null);
  // A trackpad swipe. `live` is whether it holds a card, decided when it starts.
  const swipe = useRef({ dx: 0, started: false, live: false, done: false, quiet: 0, peak: 0, low: 0 });
  // The card under a finger or trackpad right now, how far out it is, and the drag's px per p.
  const drag = useRef<{ card: HTMLLIElement; p: number; reach: number } | null>(null);
  const pointer = useRef<{
    id: number;
    x: number;
    y: number;
    lastX: number;
    t: number;
    v: number;
    live: boolean;
  } | null>(null);
  // The click that ends a pointer drag isn't a tap on the photo.
  const dragged = useRef(false);
  const running = count > 1 && !paused && !held.hover && !held.focus;

  function settled() {
    busy.current = false;
    const then = queued.current;
    queued.current = null;
    if (then) void flip(then.by, then.side);
  }

  // Forward tosses the top card aside and slides it back in at the bottom. Back does the
  // reverse: pulls the bottom card out to the side and slides it in on top. Either way
  // round, it wraps past the ends of the pile. `start` is how far out a drag already has it.
  async function flip(by: 1 | -1, side: 1 | -1 = 1, start = 0) {
    if (busy.current || drag.current) {
      queued.current = { by, side };
      playing.current?.updatePlaybackRate(HURRY);
      return;
    }
    const from = shown.current;
    const after = (from + by + count) % count;
    const card = cards.current[by === 1 ? from : after];
    const oldTop = cards.current[from];
    if (!card || !oldTop) return;
    busy.current = true;
    // The old top card goes inert (and some browsers blur it then), so note focus
    // first and carry it over to the new top card.
    const hadFocus = oldTop.contains(document.activeElement);
    const refocus = () => {
      if (hadFocus) cards.current[after]?.querySelector('button')?.focus();
    };
    shown.current = after;
    if (reducedMotion()) {
      card.style.transform = '';
      flushSync(() => setTop(after));
      refocus();
    } else {
      // From rest it speeds up as it leaves. Out of a drag it's already moving, so it carries
      // on at speed and slows, and only has the rest of the way to go.
      const out = card.animate([{ transform: pulled(start) }, { transform: pulled(side) }], {
        duration: Math.max(80, 200 * (1 - Math.abs(start))),
        easing: start ? 'cubic-bezier(0,0,.2,1)' : 'cubic-bezier(.4,0,1,1)',
        fill: 'forwards',
      });
      card.style.transform = '';
      playing.current = out;
      await out.finished;
      // Restack the pile while it's off to the side, then slide it home.
      flushSync(() => setTop(after));
      refocus();
      const back = card.animate([{ transform: pulled(side) }, { transform: 'none' }], {
        duration: 340,
        easing: 'cubic-bezier(.2,.9,.3,1.15)',
      });
      if (queued.current) back.playbackRate = HURRY;
      playing.current = back;
      out.cancel();
      await back.finished;
      playing.current = null;
    }
    settled();
  }
  const next = () => flip(1);

  // Drags move a card with the finger. Going left it's the top card, on its way to the bottom.
  // Going right it's the bottom card, coming out from under the pile to go on top.
  function startDrag() {
    const card = cards.current[shown.current];
    if (busy.current || drag.current || !card) return false;
    drag.current = { card, p: 0, reach: card.offsetWidth * REACH };
    return true;
  }

  function moveDrag(px: number) {
    const d = drag.current;
    if (!d) return;
    const p = Math.max(-1, Math.min(1, px / d.reach));
    const card = cards.current[p < 0 ? shown.current : (shown.current - 1 + count) % count];
    if (!card) return;
    if (card !== d.card) {
      d.card.style.transform = '';
      d.card = card;
    }
    card.style.transform = pulled(p);
    d.p = p;
  }

  async function endDrag(keep: boolean) {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    if (keep && d.p !== 0) return flip(d.p < 0 ? 1 : -1, d.p < 0 ? -1 : 1, d.p);
    d.card.style.transform = '';
    if (reducedMotion()) return settled();
    busy.current = true;
    const home = d.card.animate([{ transform: pulled(d.p) }, { transform: 'none' }], {
      duration: 280,
      easing: 'cubic-bezier(.2,.9,.3,1.15)',
    });
    playing.current = home;
    await home.finished;
    playing.current = null;
    settled();
  }

  function endPointer(e: ReactPointerEvent, released: boolean) {
    const g = pointer.current;
    if (!g || e.pointerId !== g.id) return;
    pointer.current = null;
    if (!g.live) return;
    dragged.current = true;
    const p = drag.current?.p ?? 0;
    // A finger that stopped before lifting isn't flicking, however fast it went before.
    const flung = e.timeStamp - g.t < 100 && Math.abs(g.v) > FLING && Math.sign(g.v) === Math.sign(p);
    void endDrag(released && (Math.abs(p) > KEEP || flung));
  }

  // Two-finger sideways swipes on a trackpad: left for the next photo, right for the last one.
  // The card follows the fingers, then flips or springs home. Up and down still scroll the
  // page. Not a React onWheel, which can't stop the browser reading the swipe as Back or Forward.
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      const s = swipe.current;
      const size = Math.abs(e.deltaX);
      clearTimeout(s.quiet);
      s.quiet = window.setTimeout(() => {
        if (s.live && !s.done) void endDrag(Math.abs(drag.current?.p ?? 0) > KEEP);
        s.dx = 0;
        s.started = false;
        s.done = false;
      }, SWIPE_QUIET_MS);
      if (s.done) {
        // Browsers don't say when a coast ends and a new swipe begins, but a coast only slows
        // down. Turning around, or speeding up again once it has slowed, is a new swipe. A
        // pixel or two the other way is just the fingers lifting off.
        const turned = Math.sign(-e.deltaX) !== Math.sign(s.dx) && size > 3;
        if (!turned && size > s.peak && s.low >= s.peak / 2) {
          s.peak = size;
          s.low = size;
          return;
        }
        s.low = Math.min(s.low, size);
        const renewed = s.low < s.peak / 2 && size > s.low * 2 + 4;
        if (!turned && !renewed) return;
        s.dx = 0;
        s.started = false;
        s.done = false;
      }
      // Which way the fingers went, right positive, so the card goes the same way.
      s.dx -= e.deltaX;
      if (!s.started) {
        s.started = true;
        s.live = startDrag();
      }
      if (s.live) {
        moveDrag(s.dx);
        if (Math.abs(drag.current?.p ?? 0) < TRACKPAD_TOSS) return;
        void endDrag(true);
      } else {
        if (Math.abs(s.dx) < SWIPE_PX) return;
        void flip(s.dx < 0 ? 1 : -1, s.dx < 0 ? -1 : 1);
      }
      s.done = true;
      s.peak = size;
      s.low = size;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  });

  // Restarts after every flip, so a tap gets a full turn before the next one.
  useEffect(() => {
    if (!running || reducedMotion()) return;
    // Skipped mid-flip rather than queued, so it never adds a second flip to a tap or swipe.
    const id = setTimeout(() => {
      if (!busy.current && !drag.current) void next();
    }, HOLD_MS);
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
        // pan-y: the page still scrolls up and down under a finger; sideways is ours.
        className="grid touch-pan-y"
        onPointerDown={(e) => {
          // A second pointer (a mouse during a touch drag) mustn't take over the held card.
          if (pointer.current?.live) return;
          dragged.current = false;
          if (!e.isPrimary || e.button !== 0) return;
          const { clientX: x, clientY: y, timeStamp: t } = e;
          pointer.current = { id: e.pointerId, x, y, lastX: x, t, v: 0, live: false };
        }}
        onPointerMove={(e) => {
          const g = pointer.current;
          if (!g || e.pointerId !== g.id) return;
          // Released outside the pile, so its pointerup never came here.
          if (!(e.buttons & 1)) return endPointer(e, false);
          const dx = e.clientX - g.x;
          if (!g.live) {
            const dy = e.clientY - g.y;
            if (Math.max(Math.abs(dx), Math.abs(dy)) < DRAG_START_PX) return;
            if (Math.abs(dy) >= Math.abs(dx)) {
              pointer.current = null;
              return;
            }
            // Mid-flip there's no card to hold, but a sideways drag still isn't a tap.
            if (!startDrag()) {
              pointer.current = null;
              dragged.current = true;
              return;
            }
            g.live = true;
            e.currentTarget.setPointerCapture(e.pointerId);
          }
          const dt = e.timeStamp - g.t;
          // Smoothed, so one jittery event at the end doesn't decide a fling.
          if (dt > 0) g.v = 0.7 * ((e.clientX - g.lastX) / dt) + 0.3 * g.v;
          g.lastX = e.clientX;
          g.t = e.timeStamp;
          moveDrag(dx);
        }}
        onPointerUp={(e) => endPointer(e, true)}
        onPointerCancel={(e) => endPointer(e, false)}
        onClickCapture={(e) => {
          // detail 0 is a keyboard press, never the end of a drag.
          if (!dragged.current || e.detail === 0) return;
          dragged.current = false;
          e.stopPropagation();
        }}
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
