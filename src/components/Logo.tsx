import { cn } from 'cn';

import animatedLogoUrl from '@/assets/logo-animated.svg';
import logoUrl from '@/assets/logo.svg';
import { site } from '@/lib/site';

// Traced from the band's hand-drawn lemon logo. logo-animated.svg is logo.svg
// plus a <style> block that draws each highlighter swipe on in turn, so keep the
// two in sync. Browsers don't reliably pass reduced-motion into SVG images, so
// the page picks the file.
export function Logo({ className }: { className?: string }) {
  return (
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcSet={logoUrl} />
      <img src={animatedLogoUrl} alt={site.name} width={581} height={399} className={cn('h-auto', className)} />
    </picture>
  );
}
