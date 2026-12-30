// Where the band gets the mixer app. Not linked from the site, and noindex.
import { createFileRoute } from '@tanstack/react-router';

import { SectionHeading } from '@/components/SectionHeading';
import { buttonVariants } from '@/components/ui/button';
import { site } from '@/lib/site';

export const Route = createFileRoute('/app')({
  head: () => ({ meta: [{ title: `Mixery Business • ${site.name}` }, { name: 'robots', content: 'noindex' }] }),
  component: AppPage,
});

function AppPage() {
  return (
    <main className="flex-1 paper">
      <div className="mx-auto max-w-xl px-4 py-12">
        <SectionHeading as="h1">Mixery Business</SectionHeading>
        <p className="mb-6 text-lg">The band’s mixer app, for Android phones. This is always the newest version.</p>
        <a href="https://apps.mikesemoband.com/mixery-business.apk" className={buttonVariants({ size: 'lg' })}>
          Download for Android
        </a>
        <ol className="mt-8 list-decimal space-y-2 pl-5">
          <li>Tap the button, then open the file when it’s done.</li>
          <li>If your phone asks, allow installs from your browser, then go back.</li>
          <li>Tap Install.</li>
        </ol>
        <p className="mt-6 text-sm">Phone won’t install it? Message Mike, who may need to approve your phone first.</p>
      </div>
    </main>
  );
}
