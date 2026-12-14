// Cloudflare Turnstile, the "are you human" check in front of the booking form and the vote.
// The server side is verifyTurnstile in src/server/turnstile.ts.
import { useEffect, useRef, useState, type RefObject } from 'react';

import type { Theme } from '@/lib/theme';

type Turnstile = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let scriptLoad: Promise<Turnstile> | undefined;
// Load api.js once per page, straight from Cloudflare (their docs: never proxy or cache it).
function loadTurnstile() {
  scriptLoad ??= new Promise<Turnstile>((resolve, reject) => {
    if (window.turnstile) return resolve(window.turnstile);
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('turnstile missing')));
    s.onerror = () => {
      scriptLoad = undefined;
      reject(new Error('turnstile failed to load'));
    };
    document.head.appendChild(s);
  });
  return scriptLoad;
}

let keyLoad: Promise<string> | undefined;
// Fetched once per page, so toggling the theme doesn't ask again.
function loadSiteKey() {
  keyLoad ??= fetch('/api/contact', { headers: { Accept: 'application/json' } })
    .then((res) => res.json() as Promise<{ siteKey?: string }>)
    .then(({ siteKey }) => {
      if (!siteKey) throw new Error('no site key configured');
      return siteKey;
    })
    .catch((err: unknown) => {
      keyLoad = undefined;
      throw err;
    });
  return keyLoad;
}

// Renders the widget into `box` while `enabled`, and again when the theme flips so
// it matches the page. `reset` spends the token and asks for a new one: tokens are
// single use, so call it after a failed send. A successful one turns `enabled` off.
// `action` names the form; the server checks the token was minted for it.
export function useTurnstile(
  box: RefObject<HTMLElement | null>,
  { enabled, theme, action }: { enabled: boolean; theme: Theme | undefined; action: string },
) {
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const widget = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled || !theme) return;
    let cancelled = false;
    (async () => {
      try {
        const [siteKey, ts] = await Promise.all([loadSiteKey(), loadTurnstile()]);
        if (cancelled || !box.current) return;
        widget.current = ts.render(box.current, {
          sitekey: siteKey,
          action,
          theme,
          size: 'flexible',
          callback: (t: string) => {
            setToken(t);
            setError('');
          },
          'expired-callback': () => setToken(''),
          'error-callback': () => {
            setToken('');
            setError('The "are you human" check hit a snag. It will retry; reload if it keeps failing.');
          },
        });
      } catch {
        if (!cancelled) setError("The form can't send right now. Try again later, or email us.");
      }
    })();
    return () => {
      cancelled = true;
      if (widget.current) window.turnstile?.remove(widget.current);
      widget.current = null;
      setToken('');
    };
  }, [box, enabled, theme, action]);

  const reset = () => {
    setToken('');
    if (widget.current) window.turnstile?.reset(widget.current);
  };

  return { token, error, setError, reset };
}
