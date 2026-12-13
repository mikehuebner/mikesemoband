// The error note under a form field, shared by the booking and mailing-list forms.
import { cn } from 'cn';
import { useState } from 'react';

// Always mounted, so a live region exists before its text does and the line can
// open and close its height. While closing it keeps the last message (hidden from
// screen readers) so there's something to fold away. `closed` cancels the parent's
// gap, so a hidden line takes no room. A new message scribbles in again.
export function ErrorLine({
  id,
  text,
  alert,
  closed = '-mt-1.5',
}: {
  id?: string;
  text: string;
  alert?: boolean;
  closed?: string;
}) {
  const [last, setLast] = useState(text);
  if (text && text !== last) setLast(text);
  return (
    <div
      className={cn(
        'grid transition-[grid-template-rows,margin,opacity] duration-300 ease-out motion-reduce:transition-none',
        text ? 'grid-rows-[1fr]' : cn('grid-rows-[0fr] opacity-0', closed),
      )}
    >
      <p
        id={id}
        role={alert ? 'alert' : undefined}
        className="min-h-0 overflow-hidden font-display text-base text-destructive"
      >
        {text ? (
          <span key={text} className="inline-block origin-left animate-scrawl motion-reduce:animate-none">
            {text}
          </span>
        ) : (
          <span aria-hidden>{last}</span>
        )}
      </p>
    </div>
  );
}
