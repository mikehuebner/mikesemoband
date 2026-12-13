import { cn } from 'cn';
import { MoonIcon, SunIcon } from 'lucide-react';
import type { MouseEvent } from 'react';

import { buttonVariants } from '@/components/ui/button';
import { reducedMotion } from '@/lib/motion';
import { currentTheme, setTheme, useTheme } from '@/lib/theme';

// Light/dark switch. The icon is picked by CSS so it is right from first paint;
// the new theme spreads out from the button in a circle.
export function ThemeToggle({ className }: { className?: string }) {
  const theme = useTheme();

  const toggle = (e: MouseEvent<HTMLButtonElement>) => {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    if (!document.startViewTransition || reducedMotion()) return setTheme(next);

    const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document
      .startViewTransition(() => setTheme(next))
      .ready.then(() =>
        document.documentElement.animate(
          {
            clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`],
          },
          {
            duration: 450,
            easing: 'cubic-bezier(0.65, 0, 0.35, 1)',
            pseudoElement: '::view-transition-new(root)',
          },
        ),
      )
      .catch(() => {});
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Dark mode"
      aria-pressed={theme && theme === 'dark'}
      className={cn(buttonVariants({ variant: 'outline', size: 'icon' }), className)}
    >
      <MoonIcon className="dark:hidden" />
      <SunIcon className="hidden dark:block" />
    </button>
  );
}
