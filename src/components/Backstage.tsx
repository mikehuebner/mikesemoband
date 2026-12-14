// Shared bits for the /backstage pages (band only, behind Cloudflare Access).
import { Link } from '@tanstack/react-router';
import { cn } from 'cn';
import type { ReactNode } from 'react';

import { STATE_LABEL, type VoteState } from '@/lib/vote';

export const PANEL = 'border-2 border-ink bg-card p-4 shadow-[4px_4px_0_var(--ink)]';

export function BackstagePage({ title, back, children }: { title: string; back?: boolean; children: ReactNode }) {
  return (
    <main className="flex-1 paper">
      <div className="mx-auto max-w-3xl px-4 py-8">
        <nav className="mb-4 flex gap-4 text-sm underline-offset-4">
          {back && (
            <Link to="/backstage" className="underline">
              ← All shows
            </Link>
          )}
          <Link to="/backstage/songs" className="underline">
            Song list
          </Link>
        </nav>
        <h1 className="mb-6 font-display text-4xl">
          <span className="highlight">{title}</span>
        </h1>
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
