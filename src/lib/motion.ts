// Motion helpers for scripted animations. CSS ones use `motion-reduce:` instead.

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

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
