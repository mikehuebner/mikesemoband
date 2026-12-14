import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
// Band member polaroids in a horizontal scroll-snap row: one at a time on phones,
// several on wider screens, with arrow buttons for anyone without a trackpad.
// The row bleeds to both edges of the screen so cards run off the sides rather than
// being clipped at the content column. --bleed is the gap from the screen edge to that
// column (max-w-6xl + px-4 in the page's Section), so the first card lines up with the heading.
import { useInView } from 'motion/react';
import { useEffect, useRef, useState } from 'react';

import { Polaroid, tilts } from '@/components/Scrapbook';
import { Button } from '@/components/ui/button';
import { reducedMotion } from '@/lib/motion';
import type { Member } from '@/server/photos';

export function MemberCarousel({ members }: { members: Member[] }) {
  const track = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  // Once the row is about a screen away, fetch every member's photo, not just the ones in
  // view, so swiping to the next card never waits on its photo. There are only a handful.
  const near = useInView(track, { once: true, margin: '100% 0px' });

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
    const card = el?.firstElementChild;
    if (!el || !(card instanceof HTMLElement)) return;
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
          <li key={member.id} className="shrink-0 basis-[78%] snap-start sm:basis-64 lg:basis-72">
            <Polaroid
              label={member.photo ? [member.name, member.role.toLowerCase()].filter(Boolean).join(', ') : 'Photo'}
              photo={member.photo ?? undefined}
              placeholder={member.placeholder}
              eager={near}
              sizes="(min-width: 1024px) 288px, (min-width: 640px) 256px, 78vw"
              caption={[member.name, member.role.toLowerCase()].filter(Boolean).join(' • ')}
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
