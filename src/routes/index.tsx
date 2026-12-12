import { Link, createFileRoute } from '@tanstack/react-router'
import { cn } from 'cn'
import { BandsintownWidget } from '#/components/BandsintownWidget'
import { Logo } from '#/components/Logo'
import { MailingListForm } from '#/components/MailingListForm'
import { MemberCarousel } from '#/components/MemberCarousel'
import { Placeholder } from '#/components/Placeholder'
import { Doodle, Pin, Polaroid, tilts } from '#/components/Scrapbook'
import { RansomText, SectionHeading } from '#/components/SectionHeading'
import { buttonVariants } from '#/components/ui/button'
import { coveredBands, site } from '#/lib/site'

// A random 15 of the bands (phones show 10), picked in the loader so the server and browser
// agree, and every visit gets a new mix.
export const Route = createFileRoute('/')({
  loader: () => ({ bands: shuffle(coveredBands).slice(0, 15) }),
  component: Home,
})

function shuffle<T>(items: readonly T[]) {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

// Stickers keep their printed colours in both light and dark mode.
const stickers = [
  'bg-highlighter text-[#151515] text-xl',
  'rounded-full bg-[#fbfaf6] text-[#151515] text-lg',
  'bg-[#6a3fd4] text-white text-2xl',
  'rounded-xl bg-marker-red text-white text-2xl', // large text keeps white-on-red readable
  'bg-[#fbfaf6] text-[#151515] text-xl',
  'rounded-full bg-[#2f4fd8] text-white text-xl',
]

function Section({
  id,
  className,
  children,
}: {
  id: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <section id={id} className={cn('paper scroll-mt-14 border-b-2 border-ink', className)}>
      <div className="mx-auto max-w-6xl px-4 py-16">{children}</div>
    </section>
  )
}

function Home() {
  const { bands } = Route.useLoaderData()
  return (
    <main className="overflow-x-clip">
      <section className="paper relative border-b-2 border-ink">
        <Doodle kind="star" className="absolute top-8 right-[8%] size-10 text-pen-purple" />
        <Doodle kind="heart" className="absolute bottom-10 left-[46%] hidden size-9 text-pen-blue md:block" />
        <Doodle kind="star" className="absolute bottom-6 left-6 size-7 rotate-12 text-pen-blue" />
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-12 md:grid-cols-[1.15fr_0.85fr] md:py-20">
          <div>
            <Logo className="w-full max-w-lg -rotate-2" />
            <h1 className="mt-8 text-2xl sm:text-4xl">
              <RansomText>Seattle&apos;s emo &amp; pop-punk tribute band</RansomText>
            </h1>
            <p className="mt-6 max-w-md -rotate-1 font-display text-xl text-pen-purple">
              the songs you screamed along to in 2003, played loud and live ♥
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <a href="#shows" className={cn(buttonVariants({ size: 'lg' }), '-rotate-2 text-lg')}>
                Where&apos;s the next show?
              </a>
              <Link
                to="/book"
                className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'rotate-1 text-lg')}
              >
                Book us
              </Link>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-sm">
            {/* PLACEHOLDER: live band photo. */}
            <Polaroid label="Live band photo" caption="us, being loud" className="rotate-3" />
            <div
              aria-hidden
              className="absolute -top-8 -left-8 flex size-32 -rotate-12 items-center justify-center bg-highlighter text-center font-display text-base leading-tight text-[#151515] sm:-left-12"
              style={{
                clipPath:
                  'polygon(50% 0,61% 15%,79% 7%,80% 26%,98% 30%,88% 46%,100% 62%,82% 69%,84% 88%,65% 84%,54% 100%,43% 85%,24% 94%,22% 75%,3% 70%,14% 54%,0 37%,19% 30%,17% 11%,36% 16%)',
              }}
            >
              sing
              <br />
              along!!
            </div>
            <div
              aria-hidden
              className="absolute -right-3 -bottom-6 flex size-24 rotate-12 flex-col items-center justify-center rounded-full border-2 border-ink bg-ink text-center text-xs font-bold tracking-widest text-background uppercase sm:-right-8"
            >
              <span>est.</span>
              <span className="font-display text-lg tracking-normal normal-case">Seattle</span>
              <span>WA</span>
            </div>
          </div>
        </div>
      </section>

      <section className="corkboard border-b-2 border-ink">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 lg:grid-cols-[1.4fr_1fr]">
          <div
            id="shows"
            className="relative scroll-mt-20 rotate-[-0.6deg] border-2 border-ink bg-card p-5 shadow-[8px_8px_0_rgba(0,0,0,.45)] sm:p-8"
          >
            <Pin className="-top-2 left-6" />
            <Pin className="-top-2 right-6" />
            <SectionHeading className="mb-6">Upcoming shows</SectionHeading>
            <BandsintownWidget />
          </div>

          <div id="watch" className="scroll-mt-20 space-y-10">
            <h2 className="sr-only">Watch us live</h2>
            {/* PLACEHOLDER: two YouTube embeds. */}
            {['loud.', 'louder.'].map((caption, i) => (
              <div
                key={caption}
                className={cn(
                  'relative border-2 border-ink bg-card p-3 pb-2 shadow-[6px_6px_0_rgba(0,0,0,.45)]',
                  i === 0 ? 'rotate-2' : '-rotate-2',
                )}
              >
                <Pin className="-top-2 left-1/2 -translate-x-1/2" />
                <Placeholder label="Live video (YouTube)" className="aspect-video rounded-none" />
                <p className="mt-2 font-display text-lg">{caption}</p>
              </div>
            ))}
            <a
              href={site.socials.youtube}
              target="_blank"
              rel="noreferrer"
              className="inline-block -rotate-2 bg-ink px-3 py-1 font-display text-lg text-background"
            >
              More on our YouTube channel
            </a>
          </div>
        </div>
      </section>

      <Section id="songs">
        <SectionHeading>Bands we cover</SectionHeading>
        {/* Phones: a setlist taped to the page. Keeps its paper colours in dark mode. */}
        <div className="relative mx-auto max-w-sm -rotate-1 border-2 border-[#151515] bg-[#fbfaf6] px-6 pt-8 pb-6 text-[#151515] shadow-[6px_6px_0_var(--ink)] sm:hidden">
          <div
            aria-hidden
            className="absolute -top-3 left-1/2 h-6 w-24 -translate-x-1/2 rotate-2 bg-[#e9dfc0]/90 shadow-[0_1px_2px_rgba(0,0,0,.2)]"
          />
          <ol className="list-inside list-decimal space-y-1.5 font-display text-xl marker:text-base marker:text-[#6a3fd4]">
            {bands.slice(0, 10).map((band) => (
              <li key={band}>{band}</li>
            ))}
          </ol>
        </div>
        {/* Bigger screens: a guitar case covered in stickers. */}
        <ul className="hidden flex-wrap items-center justify-center gap-x-3 gap-y-5 rounded-[2.5rem] border-2 border-ink bg-[#1f1d1b] px-10 py-10 shadow-[8px_8px_0_var(--ink)] sm:flex">
          {bands.map((band, i) => (
            <li
              key={band}
              className={cn(
                'border-2 border-[#151515] px-4 py-2 font-display shadow-[3px_3px_0_rgba(0,0,0,.6)]',
                // Step by 5 so a sticker colour doesn't always get the same tilt.
                tilts[(i * 5) % tilts.length],
                stickers[i % stickers.length],
              )}
            >
              {band}
            </li>
          ))}
        </ul>
        <p className="mt-6 max-w-md rotate-1 font-display text-lg text-pen-blue">
          got a song you need to hear? tell us at a show or{' '}
          <a href={site.socials.instagram} target="_blank" rel="noreferrer" className="underline">
            on Instagram
          </a>
        </p>
      </Section>

      <Section id="mailing-list">
        <div className="on-highlighter mx-auto max-w-xl -rotate-1 p-6 shadow-[6px_8px_0_rgba(0,0,0,.25)] sm:p-8">
          <h2 className="font-display text-3xl sm:text-4xl">psst. don&apos;t miss a show</h2>
          <p className="mt-2">Join the mailing list. We only email when there&apos;s a show.</p>
          <MailingListForm />
        </div>
      </Section>

      <Section id="band">
        <SectionHeading className="mb-10">Meet the band</SectionHeading>
        <MemberCarousel />
      </Section>

      <section className="bg-inverse text-inverse-foreground">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-16 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-display text-4xl sm:text-6xl">
              Book us<span className="text-highlighter">!!</span>
            </h2>
            <p className="mt-3 max-w-prose text-lg opacity-80">
              Book us for your emo night, your party, your whatever. We&apos;ll bring the eyeliner.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Doodle kind="arrow" className="hidden h-12 w-20 rotate-12 text-highlighter md:block" />
            <Link to="/book" className={cn(buttonVariants({ size: 'lg' }), 'h-12 rotate-2 px-5 text-xl')}>
              Send a booking request
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}
