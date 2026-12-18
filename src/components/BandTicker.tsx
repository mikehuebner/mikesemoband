import { cn } from 'cn';
import { PauseIcon, PlayIcon } from 'lucide-react';
// "Bands we cover" as two strips of tape rolling slowly in opposite directions.
// Each strip is a real scroll strip: the roll just moves its scroll position, so swiping,
// trackpads and arrow keys all work. The names are in it three times and the position is
// kept around the middle copy, so there's never an end to scroll off. Hovering or focusing
// a strip holds it, touching one pauses both until the play button, and the button pauses
// everything (WCAG 2.2.2). Reduced motion: no roll; the strips still swipe.
import { useEffect, useRef, useState } from 'react';

import { Doodle } from '@/components/Scrapbook';
import { Button } from '@/components/ui/button';
import { reducedMotion, wrap } from '@/lib/motion';

const PX_PER_SECOND = 38;

export function BandTicker({ bands, lobster }: { bands: string[]; lobster: boolean }) {
  const [paused, setPaused] = useState(false);
  const half = Math.ceil(bands.length / 2);

  return (
    <div>
      {/* Wider than the screen so the tilted ends never show. */}
      <div className="mx-[calc(50%-50vw-2rem)] space-y-6 py-4">
        <Strip bands={bands.slice(0, half)} n={1} paused={paused} onTouch={() => setPaused(true)} />
        <Strip bands={bands.slice(half)} n={2} paused={paused} onTouch={() => setPaused(true)} />
      </div>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <Button
          variant="outline"
          size="icon"
          aria-label={paused ? 'Roll the tape' : 'Pause the tape'}
          onClick={() => setPaused((p) => !p)}
          className="motion-reduce:hidden"
        >
          {paused ? <PlayIcon /> : <PauseIcon />}
        </Button>
        {/* Easter egg for our Rock Lobster cover. Stuck on below the tape, never in it:
            the tape loops, so in it the line would land mid-list. */}
        {lobster && (
          <p className="relative z-10 -mt-8 ml-auto rotate-3 rounded-[1rem_0.25rem] border-2 border-print-ink bg-marker-red px-4 py-2 font-display text-lg text-white shadow-[3px_3px_0_rgba(0,0,0,.6)] outline-2 -outline-offset-6 outline-white/70 outline-dashed">
            and a lobster of the rock variety
          </p>
        )}
      </div>
    </div>
  );
}

function Strip({ bands, n, paused, onTouch }: { bands: string[]; n: 1 | 2; paused: boolean; onTouch: () => void }) {
  const scroller = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLUListElement>(null);
  const copyWidth = useRef(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const held = hovered || focused;

  useEffect(() => {
    const el = scroller.current;
    const ul = track.current;
    if (!el || !ul) return;
    // Jumping mid-swipe kills momentum on phones, so a swipe only wraps once it has
    // come to rest; the roll wraps itself. The middle copy leaves plenty of room meanwhile.
    let touching = false;
    let timer = 0;
    const settle = () => {
      if (copyWidth.current && !touching) el.scrollLeft = wrap(el.scrollLeft, copyWidth.current);
    };
    const settleSoon = () => {
      clearTimeout(timer);
      timer = window.setTimeout(settle, 150);
    };
    const onTouchStart = () => {
      touching = true;
    };
    const onTouchEnd = () => {
      touching = false;
      settleSoon();
    };
    const ro = new ResizeObserver(() => {
      copyWidth.current = ul.offsetWidth / 3;
      settle();
    });
    ro.observe(ul);
    el.addEventListener('scroll', settleSoon, { passive: true });
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });
    return () => {
      clearTimeout(timer);
      ro.disconnect();
      el.removeEventListener('scroll', settleSoon);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, []);

  useEffect(() => {
    const el = scroller.current;
    if (!el || paused || held || reducedMotion()) return;
    // Track the position as a float: at this speed a frame moves less than a pixel.
    let pos = el.scrollLeft;
    let last = performance.now();
    let frame = requestAnimationFrame(function roll(now) {
      const step = (PX_PER_SECOND * Math.min(now - last, 100)) / 1000;
      last = now;
      if (copyWidth.current) {
        pos = wrap(pos + (n === 1 ? step : -step), copyWidth.current);
        el.scrollLeft = pos;
      }
      frame = requestAnimationFrame(roll);
    });
    return () => cancelAnimationFrame(frame);
  }, [paused, held, n]);

  return (
    <div
      className={cn(
        'border-y-2 border-print-ink text-print-ink shadow-[0_4px_0_rgba(0,0,0,.25)]',
        n === 1 ? '-rotate-2 bg-highlighter' : 'rotate-1 bg-print-card',
      )}
    >
      <div
        ref={scroller}
        role="region"
        aria-label={`Bands we cover, strip ${n} of 2`}
        tabIndex={0}
        onPointerEnter={(e) => e.pointerType === 'mouse' && setHovered(true)}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setHovered(false)}
        onPointerDown={(e) => e.pointerType !== 'mouse' && onTouch()}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="[scrollbar-width:none] overflow-x-auto outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-scrollbar]:hidden"
      >
        <ul ref={track} className="flex w-max">
          {[0, 1, 2].map((copy) =>
            bands.map((band, i) => (
              <li
                key={`${copy}-${i}`}
                // Screen readers get the middle copy only.
                aria-hidden={copy !== 1 || undefined}
                className="flex items-center gap-4 py-2 pr-4 font-display text-xl whitespace-nowrap sm:text-2xl"
              >
                {band}
                {/* Still: the tape already moves, and a boil on every name is too busy. */}
                <Doodle kind="star" still className="size-4 text-print-purple" />
              </li>
            )),
          )}
        </ul>
      </div>
    </div>
  );
}
