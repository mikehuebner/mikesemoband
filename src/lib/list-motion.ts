// Motion for the backstage song lists and the buttons floating over them, shared so they all
// grow, shrink, press and float alike.
import { type MotionProps, useReducedMotion } from 'motion/react';

import { SPRING } from '@/lib/motion';

// Props for a Motion element inside <AnimatePresence>: it grows in from nothing and shrinks
// away, so the list around it slides instead of jumping. It springs in with the site's usual
// small bounce, and leaves without one, since a bounce past zero height has nowhere to go.
// Clipped only while moving, so shadows and a dragged row aren't cut off the rest of the time.
// Space items with padding on an inner element, not `gap` or margins: a gap stays behind when
// an item collapses, and a margin pokes out of a box with no height.
export function useCollapse(): MotionProps {
  const reduce = useReducedMotion();
  return {
    initial: { height: 0, opacity: 0, overflow: 'clip' },
    animate: { height: 'auto', opacity: 1, transitionEnd: { overflow: 'visible' } },
    exit: { height: 0, opacity: 0, overflow: 'clip', transition: { duration: reduce ? 0 : 0.18, ease: 'easeIn' } },
    transition: reduce ? { duration: 0 } : { type: 'spring', ...SPRING },
  };
}

// Props for a Motion row you tap: it gives a little under your thumb and springs back. Nothing
// with reduced motion; the colour changes on hover and press are plain CSS and stay.
export function usePress(): MotionProps {
  const reduce = useReducedMotion();
  if (reduce) return {};
  return { whileTap: { scale: 0.98 }, transition: { type: 'spring', ...SPRING } };
}

// Props for something floating over the page, like a pair of buttons, inside <AnimatePresence>:
// it rises and fades in, and sinks and fades out. Reduced motion keeps only the fade, so it
// still doesn't blink in and out.
export function useFloat(): MotionProps {
  const reduce = useReducedMotion();
  const y = reduce ? 0 : 24;
  return {
    initial: { opacity: 0, y },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y, transition: { duration: 0.15, ease: 'easeIn' } },
    transition: reduce ? { duration: 0.15 } : { type: 'spring', ...SPRING },
  };
}

// A faint highlighter wash under the pointer. Tailwind's `hover:` only applies on devices that
// can really hover, so a phone never keeps it stuck on after a tap. Pair it with a transition
// that includes background-color.
export const HOVER_WASH = 'hover:bg-highlighter/20';
