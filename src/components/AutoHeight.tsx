import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';

import { reducedMotion } from '@/lib/motion';

// Quick, settling with a small visible bounce (damping ratio ~0.7).
const SPRING = { stiffness: 520, damping: 32 };

// Springs to its content's new height when `change` changes (a new step, the
// thank-you note), so whatever sits below rides along instead of jumping. The rest
// of the time it's plain auto height: content that animates its own height (an
// error line opening) is followed exactly, not chased. A spring, not a CSS
// transition, so a change mid-flight retargets without losing speed.
// `overflow-clip`, not hidden: a hidden box can still be scrolled by
// scrollIntoView or focus. The padding (cancelled by the negative margin) keeps
// shadows and focus rings unclipped; `relative` anchors absolutely placed children.
export function AutoHeight({ change, children }: { change: unknown; children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const hold = useRef<() => void>(null);
  useEffect(() => {
    const box = outer.current;
    const el = inner.current;
    if (!box || !el) return;
    let height = el.offsetHeight;
    let target = height;
    let speed = 0;
    let frame = 0;
    let then = 0;
    const step = (now: number) => {
      const dt = then ? Math.min((now - then) / 1000, 1 / 30) : 1 / 60;
      then = now;
      speed += (SPRING.stiffness * (target - height) - SPRING.damping * speed) * dt;
      height += speed * dt;
      if (Math.abs(target - height) < 0.5 && Math.abs(speed) < 10) {
        height = target;
        speed = 0;
        frame = 0;
        box.style.height = ''; // back to auto
      } else {
        box.style.height = `${height}px`;
        frame = requestAnimationFrame(step);
      }
    };
    // Runs before paint, right after React swaps the content: pin the old height,
    // then spring to the new one.
    hold.current = () => {
      target = el.offsetHeight;
      if (reducedMotion() || (!frame && target === height)) {
        height = target;
        return;
      }
      box.style.height = `${height}px`;
      if (!frame) {
        then = 0;
        frame = requestAnimationFrame(step);
      }
    };
    const ro = new ResizeObserver(() => {
      target = el.offsetHeight;
      if (!frame) height = target;
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame);
      hold.current = null;
    };
  }, []);
  useLayoutEffect(() => hold.current?.(), [change]);
  return (
    <div ref={outer} className="-m-2 overflow-clip">
      <div ref={inner} className="relative p-2">
        {children}
      </div>
    </div>
  );
}
