import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
// Band member polaroids in a horizontal scroll-snap row: one at a time on phones,
// several on wider screens, with arrow buttons for anyone without a trackpad.
// The row bleeds to both edges of the screen so cards run off the sides rather than
// being clipped at the content column. --bleed is the gap from the screen edge to that
// column (max-w-6xl + px-4 in the page's Section), so the first card lines up with the heading.
import { useEffect, useRef, useState } from 'react';

import { Polaroid, tilts } from '@/components/Scrapbook';
import { Button } from '@/components/ui/button';
import { reducedMotion } from '@/lib/motion';
import { members } from '@/lib/site';

export function MemberCarousel() {
  const track = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const update = () =>
      setEdges({
        start: el.scrollLeft <= 1,
        end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1,
      });
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      ro.disconnect();
    };
  }, []);

  // Moves by one card; snapping lines it up exactly.
  const step = (dir: 1 | -1) => {
    const el = track.current;
    const card = el?.firstElementChild as HTMLElement | null;
    if (!el || !card) return;
    el.scrollBy({
      left: dir * card.offsetWidth,
      behavior: reducedMotion() ? 'auto' : 'smooth',
    });
  };

  return (
    <div role="region" aria-roledescription="carousel" aria-label="Band members">
      <ul
        ref={track}
        tabIndex={0}
        className="mx-[calc(50%_-_50vw)] flex snap-x snap-mandatory scroll-px-(--bleed) [scrollbar-width:none] gap-5 overflow-x-auto px-(--bleed) py-4 outline-none [--bleed:calc(max(0px,(100vw_-_72rem)/2)_+_1rem)] focus-visible:ring-3 focus-visible:ring-ring/50 md:snap-proximity [&::-webkit-scrollbar]:hidden"
      >
        {members.map((member, i) => (
          <li key={member.name} className="shrink-0 basis-[78%] snap-start sm:basis-64 lg:basis-72">
            <Polaroid
              label="Photo"
              caption={`${member.name} • ${member.role.toLowerCase()}`}
              className={tilts[i % tilts.length]}
            />
          </li>
        ))}
      </ul>
      {!(edges.start && edges.end) && (
        <div className="mt-4 flex justify-end gap-3">
          <Button
            variant="outline"
            size="icon-lg"
            aria-label="Previous member"
            disabled={edges.start}
            onClick={() => step(-1)}
          >
            <ChevronLeftIcon />
          </Button>
          <Button
            variant="outline"
            size="icon-lg"
            aria-label="Next member"
            disabled={edges.end}
            onClick={() => step(1)}
          >
            <ChevronRightIcon />
          </Button>
        </div>
      )}
    </div>
  );
}
