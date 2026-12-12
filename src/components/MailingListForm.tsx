import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'

// Bandsintown's own sign-up embed only opens this page in a new tab with the
// email filled in; the fan confirms there. Doing the same with a plain form
// lets it look like the rest of the site, and needs no script or iframe.
// The colours style that Bandsintown page to match the yellow block.
// `signature` comes from Bandsintown's embed code; it's public, not a secret.
const SUBSCRIBE_URL = 'https://www.bandsintown.com/artist-subscribe/15679172'
const settings = {
  locale: 'en',
  came_from: '701',
  utm_medium: 'web',
  utm_source: 'email_signup_form',
  utm_campaign: 'subscribe',
  'bg-color': 'rgba(246,195,51,1)',
  'text-color': 'rgba(21,21,21,1)',
  'cta-bg-color': 'rgba(251,250,246,1)',
  'cta-text-color': 'rgba(21,21,21,1)',
  'cta-border-color': 'rgba(21,21,21,1)',
  'cta-border-width': '2px',
  'cta-border-radius': '6px',
  font: 'Helvetica',
  spn: '0',
  signature: 'ZZ4f527840665f0caa3af8d83da7905ace58462dc4421e38a067293a73c209c1cd',
}

export function MailingListForm() {
  return (
    <form action={SUBSCRIBE_URL} method="get" target="_blank" rel="noopener" className="mt-5">
      {Object.entries(settings).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <label htmlFor="ml-email" className="sr-only">
        Email address
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          id="ml-email"
          name="newsletter_email"
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          aria-describedby="ml-note"
          className="h-11 flex-1 border-2 border-ink bg-card text-base dark:bg-card"
        />
        <Button type="submit" variant="outline" size="lg" className="h-11 rotate-1 px-5 text-lg">
          Sign me up
        </Button>
      </div>
      <p id="ml-note" className="mt-2 text-sm text-muted-foreground">
        Opens Bandsintown in a new tab to confirm.
      </p>
    </form>
  )
}
