// Where the band gets the mixer app. Not linked from the site, and noindex.
import { createFileRoute } from '@tanstack/react-router';

import { SectionHeading } from '@/components/SectionHeading';
import { buttonVariants } from '@/components/ui/button';
import { site } from '@/lib/site';
import { appVersionsFn } from '@/server/app-versions.functions';

export const Route = createFileRoute('/app')({
  loader: () => appVersionsFn(),
  head: () => ({ meta: [{ title: `Mixery Business • ${site.name}` }, { name: 'robots', content: 'noindex' }] }),
  component: AppPage,
});

function AppPage() {
  const { android, ios } = Route.useLoaderData();
  return (
    <main className="flex-1 paper">
      <div className="mx-auto max-w-xl px-4 py-12">
        <SectionHeading as="h1">Mixery Business</SectionHeading>
        <p className="mb-10 text-lg">The band’s mixer app. Pick your phone to get the newest version.</p>

        <section>
          <h2 className="mb-4 font-display text-2xl">iPhone</h2>
          <a href="https://testflight.apple.com/join/pgD4emNZ" className={buttonVariants({ size: 'lg' })}>
            Get it on TestFlight
          </a>
          {ios !== null && <p className="mt-3 text-sm">Version {ios}</p>}
          <ol className="mt-6 list-decimal space-y-2 pl-5">
            <li>
              Install{' '}
              <a href="https://apps.apple.com/app/testflight/id899247664" className="underline">
                TestFlight
              </a>
              , Apple’s app for trying apps early.
            </li>
            <li>Come back here and tap the button.</li>
            <li>Tap Accept, then Install.</li>
          </ol>
          <p className="mt-4 text-sm">Says it isn’t accepting testers? It’s not open yet, so try again later.</p>
        </section>

        <section className="mt-12">
          <h2 className="mb-4 font-display text-2xl">Android</h2>
          <a href="https://apps.mikesemoband.com/mixery-business.apk" className={buttonVariants({ size: 'lg' })}>
            Download for Android
          </a>
          {android !== null && <p className="mt-3 text-sm">Version {android}</p>}
          <ol className="mt-6 list-decimal space-y-2 pl-5">
            <li>Tap the button, then open the file when it’s done.</li>
            <li>If your phone asks, allow installs from your browser, then go back.</li>
            <li>Tap Install.</li>
          </ol>
          <p className="mt-4 text-sm">
            Phone won’t install it? Message Mike, who may need to approve your phone first.
          </p>
        </section>
      </div>
    </main>
  );
}
