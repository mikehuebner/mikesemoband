import { SocialLinks } from '#/components/SocialLinks'
import { site } from '#/lib/site'

export function SiteFooter() {
  return (
    <footer className="border-t border-inverse-foreground/15 bg-inverse text-inverse-foreground">
      <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-10 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="font-display text-2xl text-highlighter">{site.name}</p>
          <p className="mt-1 text-sm opacity-80">
            {site.tagline} · {site.city}
          </p>
          <a
            href={`mailto:${site.bookingEmail}`}
            className="mt-3 inline-block underline underline-offset-4"
          >
            {site.bookingEmail}
          </a>
        </div>
        <SocialLinks className="-ml-2" />
      </div>
      <p className="mx-auto max-w-5xl px-4 pb-8 text-xs opacity-60">
        Tribute band. Not affiliated with or endorsed by any of the artists
        named on this site.
      </p>
    </footer>
  )
}
