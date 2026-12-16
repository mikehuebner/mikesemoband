import { Link, rootRouteId, useLoaderData, useLocation } from '@tanstack/react-router';
import { cn } from 'cn';
import { ArrowRightIcon, XIcon } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';

import { buttonVariants } from '@/components/ui/button';
import { useFloat } from '@/lib/list-motion';

// While a show's vote is open, a sticker floats at the bottom of every page, so fans who
// didn't scan the QR code still find it. Once this phone has voted it just says thanks,
// instead of asking again. Not on the vote page itself or backstage. Closing it lasts until
// the page is reloaded.
export function VoteSticker() {
  const { vote } = useLoaderData({ from: rootRouteId });
  const { pathname } = useLocation();
  const [closed, setClosed] = useState(false);
  const float = useFloat();
  const visible = vote && !closed && !pathname.startsWith('/vote') && !pathname.startsWith('/backstage');

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-4 md:justify-end">
      <AnimatePresence>
        {visible && (
          <motion.aside
            key={vote.id}
            {...float}
            aria-label="Song vote"
            className={cn(
              'group pointer-events-auto relative w-full max-w-sm -rotate-1 border-2 border-ink bg-highlighter text-print-ink shadow-[4px_4px_0_var(--ink)]',
              // Hover peels it up off the page and straightens it; pressing the link stamps it flat
              // into its shadow. Pressing the ✕ doesn't. With reduced motion only the shadow and
              // colour change. Tailwind's `hover:` only fires on devices that can really hover.
              // The thank-you isn't a link, so it stays put.
              !vote.voted && [
                'transition-[translate,rotate,box-shadow,background-color] duration-150 ease-out',
                'hover:shadow-[6px_6px_0_var(--ink)] motion-safe:hover:-translate-0.5 motion-safe:hover:rotate-0',
                'has-[a:active]:bg-highlighter/85 has-[a:active]:shadow-none motion-safe:has-[a:active]:translate-1',
              ],
            )}
          >
            {vote.voted ? (
              <p className="p-3 pr-12 font-display text-2xl leading-tight">Thanks for voting!</p>
            ) : (
              <Link
                to="/vote/$eventId"
                params={{ eventId: vote.id }}
                search={{ from: 'sticker' }}
                className="block p-3 pr-12 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="font-display text-2xl leading-tight">
                  Vote what you want to hear {vote.tonight ? 'tonight' : `at ${vote.venue}`}
                  <ArrowRightIcon
                    aria-hidden
                    className="ml-1 inline size-5 align-[-0.1em] transition-transform duration-150 motion-safe:group-hover:translate-x-1"
                  />
                </span>
              </Link>
            )}
            <button
              type="button"
              aria-label="Hide the vote notice"
              onClick={() => setClosed(true)}
              // The ghost button's own hover is themed for the page, and in dark mode would turn
              // the ✕ light grey on the yellow.
              className={cn(
                buttonVariants({ variant: 'ghost', size: 'icon' }),
                'absolute top-1 right-1 hover:bg-print-ink/10 hover:text-print-ink dark:hover:bg-print-ink/10',
              )}
            >
              <XIcon />
            </button>
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}
