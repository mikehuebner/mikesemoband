// Motion helpers for scripted animations. CSS ones use `motion-reduce:` instead.

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Quick, settling with a small visible bounce (damping ratio ~0.7). Shared so heights, presses
// and floating buttons anywhere on the site move the same way.
export const SPRING = { stiffness: 520, damping: 32 };

const JIGGLE: Keyframe[] = [
  { transform: 'none' },
  { transform: 'translateX(-6px) rotate(-1.5deg)' },
  { transform: 'translateX(5px) rotate(1deg)' },
  { transform: 'translateX(-4px) rotate(-0.5deg)' },
  { transform: 'translateX(2px)' },
  { transform: 'none' },
];

// "Nope" wiggle on whatever needs fixing in a form. Tailwind moves things with
// `translate`, not `transform`, so this never fights a hover or press style.
export function jiggle(el: Element | null) {
  if (!el || reducedMotion()) return;
  el.animate(JIGGLE, { duration: 420, easing: 'ease-out' });
}

// Keeps a looping scroll position within half a copy of the middle of three identical copies,
// each `w` wide. Jumps are a whole copy, so they're invisible, and there's at least half a copy
// of room either way before the next one.
export const wrap = (pos: number, w: number) => (pos < w / 2 ? pos + w : pos >= 1.5 * w ? pos - w : pos);
