import { cn } from 'cn';

import animatedLogoUrl from '@/assets/logo-animated.svg';
import logoUrl from '@/assets/logo.svg';
import { site } from '@/lib/site';

// Traced from the band's hand-drawn lemon logo. logo-animated.svg is logo.svg
// plus a <style> block that draws each highlighter swipe on in turn, so keep the
// two in sync. Browsers don't reliably pass reduced-motion into SVG images, so
// the page picks the file. The lemon's black outline vanishes on dark paper, so
// dark mode traces a thin pale rim around it (four unblurred 1.5px shadows);
// the SVG can't see the site's theme toggle.
export function Logo({ className }: { className?: string }) {
  return (
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcSet={logoUrl} />
      <img
        src={animatedLogoUrl}
        alt={site.name}
        width={581}
        height={399}
        className={cn(
          'h-auto dark:drop-shadow-[1.5px_0_0_var(--rim),-1.5px_0_0_var(--rim),0_1.5px_0_var(--rim),0_-1.5px_0_var(--rim)] [--rim:rgb(207_202_189/0.55)]',
          className,
        )}
      />
    </picture>
  );
}
