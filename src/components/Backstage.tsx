// Shared bits for the /backstage pages (band only, behind Cloudflare Access).
import { Link, useRouter } from '@tanstack/react-router';
import { cn } from 'cn';
import { useState, type ComponentProps, type ReactNode } from 'react';

import { Input } from '@/components/ui/input';
import { STATE_LABEL, type VoteState } from '@/lib/vote';
import type { Result } from '@/server/photos';

export const PANEL = 'border-2 border-ink bg-card p-4 shadow-[4px_4px_0_var(--ink)]';

const TABS = [
  { tab: 'shows', to: '/backstage', label: 'Shows' },
  { tab: 'songs', to: '/backstage/songs', label: 'Songs' },
  { tab: 'fans', to: '/backstage/fans', label: 'Fans' },
  { tab: 'photos', to: '/backstage/photos', label: 'Photos' },
  { tab: 'members', to: '/backstage/members', label: 'Members' },
] as const;

// Every backstage page sits under one of the tabs; a single show counts as Shows.
export function BackstagePage({ tab, children }: { tab: (typeof TABS)[number]['tab']; children: ReactNode }) {
  return (
    <main className="flex-1 paper">
      <div className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="mb-4 font-display text-4xl">
          <span className="highlight">Backstage</span>
        </h1>
        <nav className="mb-8 grid grid-cols-5 border-2 border-ink bg-card p-1">
          {TABS.map((t) => (
            <Link
              key={t.tab}
              to={t.to}
              aria-current={t.tab === tab ? 'page' : undefined}
              className={cn(
                'py-2 text-center font-display text-sm sm:text-xl',
                t.tab === tab ? 'on-highlighter' : 'hover:bg-muted',
              )}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        {children}
      </div>
    </main>
  );
}

export function StateBadge({ state }: { state: VoteState }) {
  return (
    <span
      className={cn(
        'inline-block border-2 border-ink px-2 py-0.5 font-display text-sm',
        state === 'open' ? 'on-highlighter' : state === 'over' ? 'bg-muted' : 'bg-card',
      )}
    >
      {STATE_LABEL[state]}
    </span>
  );
}

export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className={cn(PANEL, 'p-3')}>
      <div className="font-display text-3xl">{value}</div>
      <div className="text-sm text-muted-foreground">{label}</div>
    </div>
  );
}

// A row in a list with an On/Off switch at the end. The whole row is the tap target, so it's
// easy to hit on a phone. The switch has the word on it, so "on" and "off" can't be misread.
export function SwitchRow({
  on,
  note,
  disabled,
  onClick,
  children,
}: {
  on: boolean;
  note?: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={onClick}
      className="flex w-full items-center gap-3 px-2 py-2 text-left disabled:opacity-60"
    >
      <span className={cn('flex-1', !on && 'text-muted-foreground')}>
        {children}
        {note && <span className="block text-sm">{note}</span>}
      </span>
      <span
        aria-hidden
        className={cn(
          'flex h-8 w-16 shrink-0 items-center border-2 border-ink px-1 font-display text-xs',
          on ? 'flex-row-reverse on-highlighter' : 'bg-muted',
        )}
      >
        <span className="size-5 border-2 border-ink bg-card" />
        <span className="flex-1 text-center">{on ? 'On' : 'Off'}</span>
      </span>
    </button>
  );
}

export const noindex = { meta: [{ title: 'Backstage' }, { name: 'robots', content: 'noindex' }] };

// Sends one change, then reloads the page data, even after an error, since part of a
// multi-photo upload may have gone in. Stays busy until the new data is in, so a quick second
// tap can't act on what was there before.
export function useSave() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async (call: () => Promise<Result>) => {
    setBusy(true);
    setError('');
    try {
      const res = await call().catch((): Result => ({ ok: false, error: "Couldn't save. Try again." }));
      await router.invalidate();
      if (!res.ok) setError(res.error);
      return res.ok;
    } finally {
      // A failed reload (wifi gone) mustn't leave every button stuck disabled.
      setBusy(false);
    }
  };
  return { busy, error, save };
}

// A labelled text box, big enough to type in on a phone without it zooming in.
export function Field({ label, className, ...props }: { label: string } & ComponentProps<typeof Input>) {
  return (
    <label className={cn('grid gap-1 text-sm', className)}>
      {label}
      <Input className="h-10 border-2 border-ink bg-card text-base md:text-base" {...props} />
    </label>
  );
}
