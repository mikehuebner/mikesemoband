import { cn } from 'cn';
import { Fragment } from 'react';

import { tilts } from '@/components/Scrapbook';
const cutouts = [
  'bg-ink text-background',
  'bg-highlighter text-print-ink',
  'bg-card text-foreground',
  'bg-pen-purple text-accent-foreground',
  'bg-card text-foreground underline decoration-wavy decoration-pen-blue',
];

// Words cut out of magazines and stuck down crooked, like a ransom note.
export function RansomText({ children, className }: { children: string; className?: string }) {
  return (
    <span className={cn('flex flex-wrap gap-x-2 gap-y-3 font-display leading-none', className)}>
      {children
        .split(' ')
        .filter(Boolean)
        .map((word, i) => (
          <Fragment key={i}>
            {/* Flex layout hides this space, but it keeps the words apart for
              search engines and screen readers. */}
            {i > 0 && ' '}
            <span
              className={cn(
                'inline-block border-2 border-ink px-2 pt-1.5 pb-1 shadow-[3px_3px_0_var(--ink)]',
                cutouts[i % cutouts.length],
                tilts[(i * 2) % tilts.length],
                // Every third word comes from a different "magazine".
                i % 3 === 2 && 'font-sans font-black tracking-tight uppercase',
              )}
            >
              {word}
            </span>
          </Fragment>
        ))}
    </span>
  );
}

// `as="h1"` when it's the page's title rather than a section of it.
export function SectionHeading({
  children,
  className,
  as: Heading = 'h2',
}: {
  children: string;
  className?: string;
  as?: 'h1' | 'h2';
}) {
  return (
    <Heading className={cn('mb-8 text-3xl sm:text-4xl', className)}>
      <RansomText>{children}</RansomText>
    </Heading>
  );
}
