import { rootRouteId, useLoaderData, useRouter } from '@tanstack/react-router';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { type DemoAction, demoFn, pickShowFn } from '@/server/vote.functions';

// A panel in the TanStack devtools (dev only): pretend voting is open for the next show, so
// the vote sticker, the Vote link and the ballot can be checked on any day. Off goes back to
// the real time. Uses the same pretend clock as the Demo tab on the vote page.
export function VoteDevtools() {
  const open = useLoaderData({ from: rootRouteId }).vote !== null;
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const run = async (action: DemoAction) => {
    setBusy(true);
    try {
      const eventId = await pickShowFn();
      if (eventId) await demoFn({ data: { eventId, action } });
      // Reload the page's data now, so the open-vote check skips its one-minute cache and a
      // forgotten vote brings the ballot straight back.
      await router.invalidate();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-4 p-4 text-sm">
      <label className="flex items-center gap-4">
        <Switch size="lg" checked={open} disabled={busy} onCheckedChange={(on) => run(on ? 'open' : 'real')} />
        <span>
          <strong className="block">Voting open</strong>
          Pretends it&apos;s show day for the next show. Off goes back to the real time.
        </span>
      </label>
      <div className="flex items-center gap-4">
        <Button variant="outline" disabled={busy} onClick={() => run('clear')}>
          Forget my vote
        </Button>
        <span>Wipes this browser&apos;s vote and suggestion for that show, so you can vote again.</span>
      </div>
    </div>
  );
}
