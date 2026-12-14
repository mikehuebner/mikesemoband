// The server functions the /vote and /backstage pages call. The work is in src/server/vote.ts;
// this file handles cookies, same-origin checks, Turnstile and input shapes.
import { createServerFn } from '@tanstack/react-start';
import { getCookie, getRequest, getRequestHeader, setCookie } from '@tanstack/react-start/server';

import { TURNSTILE_VOTE } from '@/lib/vote';
import { verifyTurnstile } from '@/server/turnstile';
import {
  addSong,
  allSongs,
  backstageShow,
  backstageShows,
  castVote,
  changeShow,
  demoAction,
  demoShow,
  demoTime,
  fanPage,
  fanStats,
  pickShowId,
  requireBand,
  setSongActive,
  suggest,
  type ShowChange,
} from '@/server/vote';

const FAN = 'fan'; // random ID per phone: one vote per phone per show
const DEMO_NOW = 'demo_now'; // the demo bar's pretend time (vite dev only)
const YEAR = 365 * 24 * 60 * 60;

function device() {
  const id = getCookie(FAN);
  if (id && /^[\w-]{8,64}$/.test(id)) return id;
  const fresh = crypto.randomUUID();
  setCookie(FAN, fresh, { httpOnly: true, secure: !import.meta.env.DEV, sameSite: 'lax', path: '/', maxAge: YEAR });
  return fresh;
}

// Real time, or in vite dev the demo bar's pretend time.
function now() {
  const pretend = import.meta.env.DEV ? getCookie(DEMO_NOW) : undefined;
  const at = pretend ? new Date(pretend) : new Date();
  return Number.isNaN(at.getTime()) ? new Date() : at;
}

// Refuse writes posted from other sites' pages.
function sameOrigin() {
  const request = getRequest();
  const origin = request.headers.get('Origin');
  const site = request.headers.get('Sec-Fetch-Site');
  if ((origin !== null && origin !== new URL(request.url).origin) || (site !== null && site !== 'same-origin'))
    throw new Error('Cross-origin requests are not allowed.');
}

// Access adds the header only on paths it protects (/backstage). Backstage's own data calls go
// to /_serverFn, which fans use too, so there the same signed token comes from Access's
// domain-wide cookie. requireBand verifies it either way.
const band = () => requireBand(getRequestHeader('Cf-Access-Jwt-Assertion') ?? getCookie('CF_Authorization'));

const text = (v: unknown, max: number) => {
  if (typeof v !== 'string' || v.length > max) throw new Error('Malformed request.');
  return v;
};
const eventId = (v: unknown) => {
  const id = text(v, 32);
  if (!/^\d+$/.test(id)) throw new Error('Malformed request.');
  return id;
};
const obj = (d: unknown) => {
  if (typeof d !== 'object' || d === null) throw new Error('Malformed request.');
  return d as Record<string, unknown>;
};

// ---- Fans ----

export const pickShowFn = createServerFn({ method: 'GET' }).handler(() => pickShowId(now()));

export const fanPageFn = createServerFn({ method: 'GET' })
  .validator((d: unknown) => {
    const o = obj(d);
    return { eventId: eventId(o.eventId), from: o.from === undefined ? undefined : text(o.from, 32) };
  })
  .handler(async ({ data }) => {
    const page = await fanPage(data.eventId, device(), data.from, now());
    return page && { ...page, demoNow: import.meta.env.DEV ? (getCookie(DEMO_NOW) ?? null) : null };
  });

async function human(token: unknown) {
  const request = getRequest();
  const t = typeof token === 'string' ? token : '';
  return (
    !!t &&
    t.length <= 2048 &&
    verifyTurnstile(t, {
      ip: request.headers.get('CF-Connecting-IP') ?? '',
      hostname: new URL(request.url).hostname,
      action: TURNSTILE_VOTE,
    })
  );
}
const notHuman = { ok: false as const, error: 'The "are you human" check failed. Try again.' };

export const voteFn = createServerFn({ method: 'POST' })
  .validator((d: unknown) => {
    const o = obj(d);
    if (!Number.isInteger(o.songId)) throw new Error('Malformed request.');
    return {
      eventId: eventId(o.eventId),
      songId: o.songId as number,
      token: o.token,
      from: o.from === undefined ? null : text(o.from, 32),
    };
  })
  .handler(async ({ data }) => {
    sameOrigin();
    if (!(await human(data.token))) return notHuman;
    return castVote(data.eventId, data.songId, device(), data.from, now());
  });

export const suggestFn = createServerFn({ method: 'POST' })
  .validator((d: unknown) => {
    const o = obj(d);
    return { eventId: eventId(o.eventId), text: text(o.text, 500), token: o.token };
  })
  .handler(async ({ data }) => {
    sameOrigin();
    if (!(await human(data.token))) return notHuman;
    return suggest(data.eventId, data.text, device(), now());
  });

// ---- Demo bar (vite dev only) ----

const DEMO_ACTIONS = ['early', 'open', 'ending', 'closed', 'over', 'real', 'clear', 'crowd', 'reset'] as const;
export type DemoAction = (typeof DEMO_ACTIONS)[number];

export const demoFn = createServerFn({ method: 'POST' })
  .validator((d: unknown) => {
    const o = obj(d);
    const action = text(o.action, 16) as DemoAction;
    if (!DEMO_ACTIONS.includes(action)) throw new Error('Malformed request.');
    return { eventId: eventId(o.eventId), action };
  })
  .handler(async ({ data }) => {
    if (!import.meta.env.DEV) throw new Error('Demo only.');
    sameOrigin();
    const { action } = data;
    if (action === 'clear' || action === 'crowd' || action === 'reset')
      return demoAction(data.eventId, device(), action);
    if (action === 'real') return setCookie(DEMO_NOW, '', { path: '/', maxAge: 0 });
    const show = await demoShow(data.eventId);
    if (show) setCookie(DEMO_NOW, demoTime(show, action).toISOString(), { path: '/', sameSite: 'lax' });
  });

// ---- Backstage ----

export const backstageShowsFn = createServerFn({ method: 'GET' }).handler(async () => {
  await band();
  return backstageShows(now());
});

export const fanStatsFn = createServerFn({ method: 'GET' }).handler(async () => {
  await band();
  return fanStats();
});

export const backstageShowFn = createServerFn({ method: 'GET' })
  .validator((d: unknown) => ({ eventId: eventId(obj(d).eventId) }))
  .handler(async ({ data }) => {
    await band();
    return backstageShow(data.eventId, now());
  });

export const changeShowFn = createServerFn({ method: 'POST' })
  .validator((d: unknown) => {
    const o = obj(d);
    const c = obj(o.change);
    let change: ShowChange;
    if (c.kind === 'songs' && Array.isArray(c.songIds) && c.songIds.every(Number.isInteger))
      change = { kind: 'songs', songIds: c.songIds as number[] };
    else if (c.kind === 'setlist' && Array.isArray(c.songIds) && c.songIds.every(Number.isInteger))
      change = { kind: 'setlist', songIds: c.songIds as number[] };
    else if (c.kind === 'setTime')
      change = { kind: 'setTime', setTime: c.setTime === null ? null : text(c.setTime, 19) };
    else if (c.kind === 'close' && typeof c.closed === 'boolean') change = { kind: 'close', closed: c.closed };
    else throw new Error('Malformed request.');
    return { eventId: eventId(o.eventId), change };
  })
  .handler(async ({ data }) => {
    sameOrigin();
    await band();
    return changeShow(data.eventId, data.change);
  });

export const songsFn = createServerFn({ method: 'GET' }).handler(async () => {
  await band();
  return allSongs();
});

export const saveSongFn = createServerFn({ method: 'POST' })
  .validator((d: unknown): { title: string } | { id: number; active: boolean } => {
    const o = obj(d);
    if (typeof o.title === 'string') return { title: text(o.title, 200) };
    if (Number.isInteger(o.id) && typeof o.active === 'boolean') return { id: o.id as number, active: o.active };
    throw new Error('Malformed request.');
  })
  .handler(async ({ data }) => {
    sameOrigin();
    await band();
    return 'title' in data ? addSong(data.title) : setSongActive(data.id, data.active);
  });
