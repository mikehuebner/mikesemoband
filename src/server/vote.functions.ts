// The server functions the /vote and /backstage pages call. The work is in src/server/vote.ts;
// this file handles cookies, same-origin checks, Turnstile and input shapes.
import { createServerFn } from '@tanstack/react-start';
import { getCookie, getRequest, setCookie } from '@tanstack/react-start/server';

import { TURNSTILE_VOTE } from '@/lib/vote';
import { band, sameOrigin } from '@/server/guard';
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
  openVote,
  pickShowId,
  setSongActive,
  suggest,
  type ShowChange,
} from '@/server/vote';

const FAN = 'fan'; // random ID per phone: one vote per phone per show
const DEMO_NOW = 'demo_now'; // the demo bar's pretend time (vite dev only)
const YEAR = 365 * 24 * 60 * 60;

// This phone's id if it already has one, without handing out a new one.
function knownDevice() {
  const id = getCookie(FAN);
  return id && /^[\w-]{8,64}$/.test(id) ? id : undefined;
}

function device() {
  const id = knownDevice();
  if (id) return id;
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

// What every page's header needs: the show whose vote is open, if any, and whether a band
// member is signed in to backstage. Fans have no Access cookie, so for them the band check
// answers no without verifying any token. A failed vote check only hides the vote links.
export const siteStatusFn = createServerFn({ method: 'GET' }).handler(async () => {
  const [vote, isBand] = await Promise.all([
    openVote(now(), knownDevice()).catch((error: unknown) => {
      console.error('vote check failed', error);
      return null;
    }),
    band().then(
      () => true,
      () => false,
    ),
  ]);
  return { vote, band: isBand };
});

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
    // Voting is off for new shows, so pretending a time or a crowd switches it on first.
    if (action !== 'clear' && action !== 'reset' && action !== 'real')
      await changeShow(data.eventId, { kind: 'voteOn', on: true }, now());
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
    else if (c.kind === 'voteOpens' && typeof c.before === 'number' && Number.isInteger(c.before))
      change = { kind: 'voteOpens', before: c.before };
    else if (c.kind === 'voteEnds') change = { kind: 'voteEnds', at: c.at === null ? null : text(c.at, 19) };
    else if (c.kind === 'close' && typeof c.closed === 'boolean') change = { kind: 'close', closed: c.closed };
    else if (c.kind === 'voteOn' && typeof c.on === 'boolean') change = { kind: 'voteOn', on: c.on };
    else throw new Error('Malformed request.');
    return { eventId: eventId(o.eventId), change };
  })
  .handler(async ({ data }) => {
    sameOrigin();
    await band();
    return changeShow(data.eventId, data.change, now());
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
