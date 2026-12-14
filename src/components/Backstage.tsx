// Shared bits for the /backstage pages (band only, behind Cloudflare Access).
import { Link } from '@tanstack/react-router';
import { cn } from 'cn';
import type { ReactNode } from 'react';

import { STATE_LABEL, type VoteState } from '@/lib/vote';

export const PANEL = 'border-2 border-ink bg-card p-4 shadow-[4px_4px_0_var(--ink)]';

const TABS = [
  { tab: 'shows', to: '/backstage', label: 'Shows' },
  { tab: 'songs', to: '/backstage/songs', label: 'Songs' },
  { tab: 'fans', to: '/backstage/fans', label: 'Fans' },
] as const;

// Every backstage page sits under one of the three tabs; a single show counts as Shows.
export function BackstagePage({ tab, children }: { tab: (typeof TABS)[number]['tab']; children: ReactNode }) {
  return (
    <main className="flex-1 paper">
      <div className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="mb-4 font-display text-4xl">
          <span className="highlight">Backstage</span>
        </h1>
        <nav className="mb-8 grid grid-cols-3 border-2 border-ink bg-card p-1">
          {TABS.map((t) => (
            <Link
              key={t.tab}
              to={t.to}
              aria-current={t.tab === tab ? 'page' : undefined}
              className={cn(
                'py-2 text-center font-display text-xl',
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

export const noindex = { meta: [{ title: 'Backstage' }, { name: 'robots', content: 'noindex' }] };
