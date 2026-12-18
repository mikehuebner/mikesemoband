import { Link, createFileRoute } from '@tanstack/react-router';
import { cn } from 'cn';

import { BandsintownWidget } from '@/components/BandsintownWidget';
import { BandTicker } from '@/components/BandTicker';
import { Logo } from '@/components/Logo';
import { MailingListForm } from '@/components/MailingListForm';
import { MemberCarousel } from '@/components/MemberCarousel';
import { PhotoStack } from '@/components/PhotoStack';
import { Placeholder } from '@/components/Placeholder';
import { Doodle, Pin } from '@/components/Scrapbook';
import { RansomText, SectionHeading } from '@/components/SectionHeading';
import { buttonVariants } from '@/components/ui/button';
import { VideoPlayer } from '@/components/VideoPlayer';
import { pageHead } from '@/lib/head';
import { coveredBands, site } from '@/lib/site';
import { homeMediaFn } from '@/server/photos.functions';
import { homeVideosFn } from '@/server/videos.functions';

// The bands in a new order on every visit, and on 1 in 4 visits the Rock Lobster wink.
// Picked in the loader so the server and browser agree.
export const Route = createFileRoute('/')({
  loader: async () => {
    const [media, videos] = await Promise.all([homeMediaFn(), homeVideosFn()]);
    return { bands: shuffle(coveredBands), lobster: Math.random() < 0.25, ...media, videos };
  },
  head: () => pageHead({ path: '/', title: site.name, description: site.description }),
  component: Home,
});

function shuffle<T>(items: readonly T[]) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function Section({ id, className, children }: { id: string; className?: string; children: React.ReactNode }) {
  return (
    <section id={id} className={cn('paper scroll-mt-14 border-b-2 border-ink', className)}>
      <div className="mx-auto max-w-6xl px-4 py-16">{children}</div>
    </section>
  );
}

// A pinned polaroid around a video, tilted alternately left and right down the column.
function VideoFrame({ index, caption, children }: { index: number; caption: string; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        'relative border-2 border-ink bg-card p-3 pb-2 shadow-[6px_6px_0_rgba(0,0,0,.45)]',
        index % 2 === 0 ? 'rotate-2' : '-rotate-2',
      )}
    >
      <Pin className="-top-2 left-1/2 z-10 -translate-x-1/2" />
      {children}
      {caption && <p className="mt-2 font-display text-lg">{caption}</p>}
    </div>
  );
}

function Home() {
  const { bands, lobster, photos, members, videos } = Route.useLoaderData();
  return (
    <main className="overflow-x-clip">
      <section className="relative border-b-2 border-ink paper">
        <Doodle kind="star" className="absolute top-8 right-[8%] size-10 text-pen-purple" />
        <Doodle
          kind="heart"
          variant={1}
          className="absolute bottom-10 left-[46%] hidden size-9 text-pen-blue md:block"
        />
        <Doodle kind="star" variant={1} className="absolute bottom-6 left-6 size-7 rotate-12 text-pen-blue" />
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-12 md:grid-cols-[1.15fr_0.85fr] md:py-20">
          <div>
            <Logo className="w-full max-w-lg -rotate-2" />
            <h1 className="mt-8 text-2xl sm:text-4xl">
              <RansomText>Seattle&apos;s emo &amp; pop-punk tribute band</RansomText>
            </h1>
            <p className="mt-6 max-w-md -rotate-1 font-display text-xl text-pen-purple">
              the songs you screamed along to in 2003, played loud and{' '}
              <span className="whitespace-nowrap">
                live <Doodle kind="heart" variant={2} className="inline-block size-[1em] align-[-0.1em]" />
              </span>
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <a href="#shows" className={cn(buttonVariants({ size: 'lg' }), '-rotate-2 text-lg')}>
                Where&apos;s the next show?
              </a>
              <Link to="/book" className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'rotate-1 text-lg')}>
                Book us
              </Link>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-sm">
            <PhotoStack photos={photos} />
            <div
              aria-hidden
              className="absolute -top-8 -left-8 flex size-32 -rotate-12 items-center justify-center bg-highlighter text-center font-display text-base leading-tight text-print-ink sm:-left-12"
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

      <section className="border-b-2 border-ink corkboard">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 lg:grid-cols-[1.4fr_1fr]">
          <div
            id="shows"
            className="relative rotate-[-0.6deg] scroll-mt-20 border-2 border-ink bg-card p-5 shadow-[8px_8px_0_rgba(0,0,0,.45)] sm:p-8"
          >
            <Pin className="-top-2 left-6" />
            <Pin className="-top-2 right-6" />
            <SectionHeading className="mb-6">Upcoming shows</SectionHeading>
            <BandsintownWidget />
          </div>

          <div id="watch" className="scroll-mt-20 space-y-10">
            <h2 className="sr-only">Watch us live</h2>
            {/* Placeholders until the band adds videos in Backstage → Videos. */}
            {videos.length > 0
              ? videos.map((video, i) => (
                  <VideoFrame key={video.id} index={i} caption={video.caption}>
                    <VideoPlayer youtubeId={video.youtubeId} title={video.caption || `${site.name} live`} />
                  </VideoFrame>
                ))
              : ['loud.', 'louder.'].map((caption, i) => (
                  <VideoFrame key={caption} index={i} caption={caption}>
                    <Placeholder label="Live video (YouTube)" className="aspect-video rounded-none" />
                  </VideoFrame>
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
        <BandTicker bands={bands} lobster={lobster} />
        <p className="mt-6 max-w-md rotate-1 font-display text-lg text-pen-blue">
          got a song you need to hear? tell us at a show or{' '}
          <a href={site.socials.instagram} target="_blank" rel="noreferrer" className="underline">
            on Instagram
          </a>
        </p>
      </Section>

      <Section id="mailing-list">
        <div className="mx-auto max-w-xl -rotate-1 on-highlighter p-6 shadow-[6px_8px_0_rgba(0,0,0,.25)] sm:p-8">
          <h2 className="font-display text-3xl sm:text-4xl">psst. don&apos;t miss a show</h2>
          <p className="mt-2 font-display text-sm">(we won&apos;t spam you, we&apos;re too sad to type)</p>
          <MailingListForm />
        </div>
      </Section>

      <Section id="band">
        <SectionHeading className="mb-10">Meet the band</SectionHeading>
        <MemberCarousel members={members} />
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
  );
}
