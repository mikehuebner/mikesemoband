import { cn } from 'cn'
import logoUrl from '#/assets/logo.svg'
import animatedLogoUrl from '#/assets/logo-animated.svg'

// Traced from the band's hand-drawn lemon logo. The animated version is built
// by scripts/animate-logo.py; edit logo.svg, then re-run it. Browsers don't
// reliably pass reduced-motion into SVG images, so the page picks the file.
export function Logo({ className }: { className?: string }) {
  return (
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcSet={logoUrl} />
      <img
        src={animatedLogoUrl}
        alt="Mike's Emo Band"
        width={581}
        height={399}
        className={cn('h-auto', className)}
      />
    </picture>
  )
}
