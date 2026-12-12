import { createFileRoute } from '@tanstack/react-router'
import { BookingForm } from '#/components/BookingForm'
import { Placeholder } from '#/components/Placeholder'
import { SectionHeading } from '#/components/SectionHeading'
import { Card, CardContent } from '#/components/ui/card'
import { site } from '#/lib/site'

export const Route = createFileRoute('/book')({
  head: () => ({
    meta: [
      { title: `Book ${site.name} · Seattle emo & pop-punk tribute band` },
      {
        name: 'description',
        content: `Booking ${site.name} for a venue, emo night, private party or corporate event in the Seattle area.`,
      },
    ],
  }),
  component: Book,
})

function Book() {
  return (
    <main className="paper flex-1">
      <div className="mx-auto grid max-w-5xl gap-10 px-4 py-12 md:grid-cols-[3fr_2fr]">
        <div>
          <SectionHeading>Book the band</SectionHeading>
          <p className="mb-6 max-w-prose text-sm">
            You can also just email{' '}
            <a
              href={`mailto:${site.bookingEmail}`}
              className="underline underline-offset-4"
            >
              {site.bookingEmail}
            </a>
            , idk
          </p>

          <Card className="border-2 border-ink shadow-[4px_4px_0_var(--ink)]">
            <CardContent>
              <BookingForm />
            </CardContent>
          </Card>
        </div>

        <aside className="flex flex-col gap-6">
          <div>
            <h2 className="font-display text-2xl">Good to know</h2>
            <ul className="mt-3 list-disc space-y-1 pl-5">
              <li>
                Based in Seattle, willing to travel to Tacoma or north to
                Everett!
              </li>
              <li>
                Sets are usually 45-60 minutes, always down for a full night
                though!
              </li>
              <li>Have our own drums, gear, etc.</li>
              <li>
                Prefer to share the bill with other tribute bands, but also down
                to play with original bands as well!
              </li>
            </ul>
          </div>
          <div>
            <h2 className="font-display text-2xl">Press kit</h2>
            <Placeholder
              label="Downloads: logo, photos, short bio, stage plot"
              className="mt-3 aspect-[3/2]"
            />
          </div>
        </aside>
      </div>
    </main>
  )
}
