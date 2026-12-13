import { cn } from 'cn';
import { PauseIcon, PlayIcon } from 'lucide-react';
// "Bands we cover" as two strips of tape sliding slowly in opposite directions.
// Each strip is also a scroll strip, so people can swipe or arrow-key through it.
// Hovering or focusing a strip pauses it, touching one pauses it until "roll the tape",
// and the button pauses everything (WCAG 2.2.2). Each strip holds its names twice so
// the loop is seamless; the copy is hidden from screen readers. Reduced motion: the
// strips stand still and stay swipeable.
import { useState } from 'react';

import { Doodle } from '@/components/Scrapbook';
import { Button } from '@/components/ui/button';

// Per name, so the speed stays the same as the list grows.
const SECONDS_PER_BAND = 6;

export function BandTicker({ bands, lobster }: { bands: string[]; lobster: boolean }) {
  const [paused, setPaused] = useState(false);
  const half = Math.ceil(bands.length / 2);
  const strips = [bands.slice(0, half), bands.slice(half)];

  return (
    <div>
      {/* Wider than the screen so the tilted ends never show. */}
      <div className="mx-[calc(50%-50vw-2rem)] space-y-6 py-4">
        {strips.map((strip, i) => (
          <div
            key={i}
            className={cn(
              'group/tape border-y-2 border-print-ink text-print-ink shadow-[0_4px_0_rgba(0,0,0,.25)]',
              i === 0 ? '-rotate-2 bg-highlighter' : 'rotate-1 bg-print-card',
            )}
          >
            <div
              role="region"
              aria-label={`Bands we cover, strip ${i + 1} of 2`}
              tabIndex={0}
              onPointerDown={(e) => e.pointerType !== 'mouse' && setPaused(true)}
              className="[scrollbar-width:none] overflow-x-auto px-[calc(2rem+1rem)] outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-scrollbar]:hidden"
            >
              <ul
                className={cn(
                  'flex w-max animate-tape-roll group-hover/tape:[animation-play-state:paused] group-focus-within/tape:[animation-play-state:paused] motion-reduce:animate-none',
                  i === 1 && '[animation-direction:reverse]',
                  paused && '[animation-play-state:paused]',
                )}
                style={{ animationDuration: `${strip.length * SECONDS_PER_BAND}s` }}
              >
                {[false, true].map((copy) =>
                  strip.map((band) => (
                    <li
                      key={`${copy}-${band}`}
                      aria-hidden={copy || undefined}
                      className={cn(
                        'flex items-center gap-4 py-2 pr-4 font-display text-xl whitespace-nowrap sm:text-2xl',
                        copy && 'motion-reduce:hidden',
                      )}
                    >
                      {band}
                      <Doodle kind="star" className="size-4 text-print-purple" />
                    </li>
                  )),
                )}
              </ul>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <Button variant="outline" onClick={() => setPaused((p) => !p)} className="motion-reduce:hidden">
          {paused ? <PlayIcon /> : <PauseIcon />}
          {paused ? 'roll the tape' : 'pause the tape'}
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
