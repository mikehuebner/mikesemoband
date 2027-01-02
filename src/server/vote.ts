// Show-night vote: shows from Bandsintown, the ballot, votes, suggestions and visits in D1.
// Timing rules live in src/lib/vote.ts; the server functions the pages call are in
// src/server/vote.functions.ts. Tables: migrations-shows/ (the SHOWS_DB database).
import { env } from 'cloudflare:workers';
import { createRemoteJWKSet, jwtVerify } from 'jose';

import { site } from '@/lib/site';
import {
  ballotLocked,
  FAN_PICK,
  localDay,
  localToDate,
  MAX_OPENS_BEFORE_MIN,
  MAX_SONGS,
  MAX_SUGGESTION,
  opensBeforeItCloses,
  randomPicks,
  suggestionKey,
  voteState,
  voteWinners,
  type ShowTimes,
  type SongTally,
  voteWindow,
  type VoteState,
} from '@/lib/vote';
import { errorText } from '@/server/turnstile';

type ShowRow = {
  id: string;
  starts_at: string;
  venue: string;
  city: string;
  song_ids: string | null;
  setlist: string | null;
  set_time: string | null;
  closed_at: string | null;
  opens_before: number | null;
  vote_on: number;
};
export type Show = {
  id: string;
  startsAt: string;
  venue: string;
  city: string;
  songIds: number[] | null;
  setlist: number[];
  opensBefore: number | null;
  voteEnds: string | null;
  closedAt: string | null;
  voteOn: boolean;
};
export type Song = { id: number; title: string; active: boolean };

const toShow = (r: ShowRow): Show => ({
  id: r.id,
  startsAt: r.starts_at,
  venue: r.venue,
  city: r.city,
  songIds: r.song_ids ? (JSON.parse(r.song_ids) as number[]) : null,
  // NULL means the band hasn't touched it: every show starts with just the fan pick.
  setlist: r.setlist ? (JSON.parse(r.setlist) as number[]) : [FAN_PICK],
  opensBefore: r.opens_before,
  // shortcut: set_time once held when the band went on; it now holds when voting closes.
  // Renaming the column would need a migration for no change in behavior.
  voteEnds: r.set_time,
  closedAt: r.closed_at,
  voteOn: !!r.vote_on,
});

// Times sent to the page: ISO strings, so they survive the trip as JSON.
const windowOf = (show: Show) => {
  const { opensAt, closesAt } = voteWindow(show);
  return { opensAt: opensAt.toISOString(), closesAt: closesAt.toISOString() };
};

// ---- Shows (Bandsintown → D1) ----------------------------------------------------------

type BitEvent = {
  id: string;
  starts_at?: string;
  datetime: string;
  venue: { name: string; city: string; region: string };
};
const SYNC_EVERY_MS = 10 * 60_000;
let syncedAt = 0; // per Worker isolate; good enough to keep Bandsintown calls rare

// Copies the band's shows into D1 at most every 10 minutes. If Bandsintown is down, the
// shows already in D1 still work.
export async function syncShows() {
  if (Date.now() - syncedAt < SYNC_EVERY_MS) return;
  try {
    const url = new URL(`https://rest.bandsintown.com/artists/id_${site.bandsintownId}/events`);
    url.searchParams.set('app_id', env.BANDSINTOWN_API_KEY);
    url.searchParams.set('date', 'all');
    const res = await fetch(url, { signal: AbortSignal.timeout(8_000) });
    if (!res.ok) throw new Error(`bandsintown ${res.status}`);
    const events = await res.json<BitEvent[]>();
    if (!Array.isArray(events)) throw new Error('bandsintown: not a list');
    const upsert = env.SHOWS_DB.prepare(
      `INSERT INTO shows (id, starts_at, venue, city) VALUES (?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET starts_at = excluded.starts_at, venue = excluded.venue, city = excluded.city`,
    );
    const rows = events
      .filter((e) => e.id && (e.starts_at || e.datetime))
      .map((e) =>
        upsert.bind(
          String(e.id),
          e.starts_at || e.datetime,
          e.venue?.name ?? 'TBA',
          [e.venue?.city, e.venue?.region].filter(Boolean).join(', '),
        ),
      );
    if (rows.length) await env.SHOWS_DB.batch(rows);
    syncedAt = Date.now();
  } catch (error) {
    console.error('vote: show sync failed', errorText(error));
  }
}

export async function listShows() {
  await syncShows();
  const { results } = await env.SHOWS_DB.prepare('SELECT * FROM shows ORDER BY starts_at').all<ShowRow>();
  return results.map(toShow);
}

async function getShow(id: string) {
  await syncShows();
  const row = await env.SHOWS_DB.prepare('SELECT * FROM shows WHERE id = ?').bind(id).first<ShowRow>();
  return row ? toShow(row) : null;
}

const activeSongs = async () =>
  (
    await env.SHOWS_DB.prepare('SELECT id, title FROM songs WHERE active = 1 ORDER BY title').all<{
      id: number;
      title: string;
    }>()
  ).results;

async function songsById(ids: number[]) {
  if (!ids.length) return [];
  const { results } = await env.SHOWS_DB.prepare(
    `SELECT id, title FROM songs WHERE id IN (${ids.map(() => '?').join(',')})`,
  )
    .bind(...ids)
    .all<{ id: number; title: string }>();
  // Keep the band's order.
  return ids.flatMap((id) => results.find((s) => s.id === id) ?? []);
}

// Puts MAX_SONGS random songs on an empty ballot. Setlist songs are skipped unless that would
// leave too few for a vote. Only fills an empty ballot, so two calls at once can't each pick a
// different one.
async function fillBallot(show: Show) {
  const active = await activeSongs();
  const offered = active.filter((s) => !show.setlist.includes(s.id));
  const picks = randomPicks(offered.length >= 2 ? offered : active, MAX_SONGS).map((s) => s.id);
  await env.SHOWS_DB.prepare('UPDATE shows SET song_ids = ? WHERE id = ? AND song_ids IS NULL')
    .bind(JSON.stringify(picks), show.id)
    .run();
}

// The songs on the ballot. Switching voting on fills it, but a show switched on before that
// (or wiped by the demo bar) still gets random songs once voting opens.
async function ballot(show: Show, state: VoteState) {
  if (!show.songIds && state !== 'early') {
    await fillBallot(show);
    const fresh = await env.SHOWS_DB.prepare('SELECT song_ids FROM shows WHERE id = ?')
      .bind(show.id)
      .first<string>('song_ids');
    show.songIds = fresh ? (JSON.parse(fresh) as number[]) : [];
  }
  return songsById(show.songIds ?? []);
}

// ---- Fans --------------------------------------------------------------------------------

// /vote: the show whose vote is open, else today's show, else the next one. Open first, so the
// menu's Vote link lands on the same show the sticker points at, even if an earlier show
// closed its vote early.
export async function pickShowId(now: Date) {
  const today = localDay(now);
  const upcoming = (await listShows()).filter((s) => s.startsAt.slice(0, 10) >= today);
  return (upcoming.find((s) => voteState(s, now) === 'open') ?? upcoming[0])?.id ?? null;
}

async function hasVoted(showId: string, device: string) {
  return (
    (await env.SHOWS_DB.prepare('SELECT 1 FROM votes WHERE show_id = ? AND device = ?')
      .bind(showId, device)
      .first()) !== null
  );
}

// The show fans can vote for right now, if any, so the site only points at the vote while
// there's something to do there, and whether this phone already voted on it.
// Skips the Bandsintown sync: this runs on every page, and the QR code and backstage visits
// keep the shows table fresh. Only the timing columns, to keep it cheap.
export async function openVote(now: Date, device?: string) {
  const { results } = await env.SHOWS_DB.prepare(
    'SELECT id, venue, starts_at, opens_before, set_time, closed_at FROM shows WHERE starts_at >= ? AND vote_on = 1 ORDER BY starts_at',
  )
    .bind(localDay(now))
    .all<Pick<ShowRow, 'id' | 'venue' | 'starts_at' | 'opens_before' | 'set_time' | 'closed_at'>>();
  const show = results.find(
    (r) =>
      voteState(
        {
          startsAt: r.starts_at,
          opensBefore: r.opens_before,
          voteEnds: r.set_time,
          closedAt: r.closed_at,
          voteOn: true,
        },
        now,
      ) === 'open',
  );
  if (!show) return null;
  const voted = device ? await hasVoted(show.id, device) : false;
  return { id: show.id, venue: show.venue, tonight: show.starts_at.slice(0, 10) === localDay(now), voted };
}

// Everything the fan page needs. Records the phone's first visit (and where it came from).
export async function fanPage(eventId: string, device: string, source: string | undefined, now: Date) {
  const show = await getShow(eventId);
  if (!show) return null;
  await env.SHOWS_DB.prepare('INSERT OR IGNORE INTO visits (show_id, device, source) VALUES (?, ?, ?)')
    .bind(show.id, device, source?.slice(0, 32) || null)
    .run();
  const state = voteState(show, now);
  const [songs, voted, suggestion, upcoming] = await Promise.all([
    state === 'open' ? ballot(show, state) : [],
    hasVoted(show.id, device),
    env.SHOWS_DB.prepare('SELECT text FROM suggestions WHERE show_id = ? AND device = ?')
      .bind(show.id, device)
      .first<string>('text'),
    // Any other show today or later, so the thank-you can point to where we play next.
    env.SHOWS_DB.prepare('SELECT 1 FROM shows WHERE starts_at >= ? AND id != ? LIMIT 1')
      .bind(localDay(now), show.id)
      .first(),
  ]);
  return {
    show: { id: show.id, startsAt: show.startsAt, venue: show.venue, city: show.city },
    ...windowOf(show),
    // The server's clock (the demo bar's pretend time in dev), so the countdown can start from it.
    now: now.toISOString(),
    state,
    songs,
    voted,
    hasShows: upcoming !== null,
    suggestion,
  };
}

type Result = { ok: true } | { ok: false; error: string };

// One vote per phone per show, and it's final.
export async function castVote(
  eventId: string,
  songId: number,
  device: string,
  source: string | null,
  now: Date,
): Promise<Result> {
  const show = await getShow(eventId);
  if (!show) return { ok: false, error: "We couldn't find that show." };
  const state = voteState(show, now);
  if (state === 'off') return { ok: false, error: "There's no vote at this show." };
  if (state !== 'open') return { ok: false, error: "Sorry! You've missed your window." };
  // Most likely the band swapped it out since this phone loaded the page.
  const changed: Result = { ok: false, error: 'The band just changed the list. Pick again!' };
  if (!(await ballot(show, state)).some((s) => s.id === songId)) return changed;
  // Checked again in the insert itself, in case a ballot save lands in between: a vote for a
  // song just taken off would count nowhere and still use up this phone's vote.
  const { meta } = await env.SHOWS_DB.prepare(
    `INSERT OR IGNORE INTO votes (show_id, device, song_id, source)
     SELECT ?1, ?2, ?3, ?4 WHERE EXISTS
       (SELECT 1 FROM shows, json_each(shows.song_ids) WHERE shows.id = ?1 AND json_each.value = ?3)`,
  )
    .bind(show.id, device, songId, source)
    .run();
  if (meta.changes) return { ok: true };
  if (await hasVoted(show.id, device)) return { ok: false, error: 'This phone already voted for this show.' };
  return changed;
}

// Never counted as a vote. One per phone per show; a new one replaces the old.
export async function suggest(eventId: string, text: string, device: string, now: Date): Promise<Result> {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean || !suggestionKey(clean)) return { ok: false, error: 'Type a song first.' };
  if (clean.length > MAX_SUGGESTION) return { ok: false, error: 'Keep it to a song title.' };
  const show = await getShow(eventId);
  if (!show) return { ok: false, error: "We couldn't find that show." };
  if (voteState(show, now) === 'over') return { ok: false, error: 'That show is over.' };
  await env.SHOWS_DB.prepare(
    `INSERT INTO suggestions (show_id, device, text, key) VALUES (?, ?, ?, ?)
     ON CONFLICT (show_id, device) DO UPDATE SET text = excluded.text, key = excluded.key,
       created_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
  )
    .bind(show.id, device, clean, suggestionKey(clean))
    .run();
  return { ok: true };
}

// ---- Backstage ---------------------------------------------------------------------------

let accessKeys: ReturnType<typeof createRemoteJWKSet> | undefined;

// Cloudflare Access already stops strangers at the edge; this checks its signed token too,
// so a missing Access rule doesn't leave backstage open. Locked in production until
// ACCESS_TEAM_DOMAIN and ACCESS_AUD are set. Open on your own machine (vite dev).
export async function requireBand(accessToken: string | undefined) {
  if (import.meta.env.DEV) return;
  const team = env.ACCESS_TEAM_DOMAIN;
  const audience = env.ACCESS_AUD;
  if (!team || !audience || !accessToken) throw new Error('Backstage is locked.');
  accessKeys ??= createRemoteJWKSet(new URL(`https://${team}/cdn-cgi/access/certs`));
  await jwtVerify(accessToken, accessKeys, { issuer: `https://${team}`, audience });
}

export async function backstageShows(now: Date) {
  const shows = await listShows();
  const { results: counts } = await env.SHOWS_DB.prepare(
    `SELECT id,
       (SELECT count(*) FROM visits WHERE show_id = shows.id) AS visits,
       (SELECT count(*) FROM votes WHERE show_id = shows.id) AS votes,
       (SELECT count(*) FROM suggestions WHERE show_id = shows.id) AS suggestions
     FROM shows`,
  ).all<{ id: string; visits: number; votes: number; suggestions: number }>();
  const today = localDay(now);
  const rows = shows.map((s) => ({
    id: s.id,
    startsAt: s.startsAt,
    venue: s.venue,
    city: s.city,
    state: voteState(s, now),
    picked: !!s.songIds,
    ...(counts.find((c) => c.id === s.id) ?? { visits: 0, votes: 0, suggestions: 0 }),
  }));
  return {
    upcoming: rows.filter((s) => s.startsAt.slice(0, 10) >= today),
    past: rows.filter((s) => s.startsAt.slice(0, 10) < today).reverse(),
  };
}

// The Fans tab: totals over every show, who won each vote, and what fans keep asking for.
export async function fanStats() {
  const [totals, tally, requested] = await Promise.all([
    env.SHOWS_DB.prepare(
      `SELECT (SELECT count(*) FROM visits) AS visits, (SELECT count(*) FROM votes) AS votes,
         (SELECT count(*) FROM suggestions) AS suggestions`,
    ).first<{ visits: number; votes: number; suggestions: number }>(),
    env.SHOWS_DB.prepare(
      `SELECT v.show_id AS showId, s.venue, s.starts_at AS startsAt, so.title, count(*) AS n
       FROM votes v JOIN shows s ON s.id = v.show_id JOIN songs so ON so.id = v.song_id
       GROUP BY v.show_id, v.song_id ORDER BY s.starts_at DESC, so.title`,
    ).all<SongTally>(),
    env.SHOWS_DB.prepare(
      `SELECT min(text) AS text, count(*) AS n, count(DISTINCT show_id) AS shows
       FROM suggestions GROUP BY key ORDER BY n DESC, text LIMIT 20`,
    ).all<{ text: string; n: number; shows: number }>(),
  ]);
  return {
    totals: totals ?? { visits: 0, votes: 0, suggestions: 0 },
    winners: voteWinners(tally.results),
    requested: requested.results,
  };
}

export async function backstageShow(eventId: string, now: Date) {
  const show = await getShow(eventId);
  if (!show) return null;
  const bind = <T>(sql: string) =>
    env.SHOWS_DB.prepare(sql)
      .bind(show.id)
      .all<T>()
      .then((r) => r.results);
  const [ballotSongs, setlist, songs, tally, visits] = await Promise.all([
    songsById(show.songIds ?? []),
    songsById(show.setlist),
    activeSongs(),
    bind<{ song_id: number; n: number }>('SELECT song_id, count(*) AS n FROM votes WHERE show_id = ? GROUP BY song_id'),
    bind<{ n: number }>('SELECT count(*) AS n FROM visits WHERE show_id = ?'),
  ]);
  // In the band's order, so new votes can't reshuffle the ballot while it's being edited.
  const ballotNow = ballotSongs.map((s) => ({ ...s, votes: tally.find((t) => t.song_id === s.id)?.n ?? 0 }));
  const results = [...ballotNow].sort((a, b) => b.votes - a.votes);
  // Counted from the ballot, so the shares add up even if a vote landed on a song just taken off.
  const votes = results.reduce((n, s) => n + s.votes, 0);
  const byId = new Map(setlist.map((s) => [s.id, s]));
  return {
    show: { id: show.id, startsAt: show.startsAt, venue: show.venue, city: show.city, voteEnds: show.voteEnds },
    ...windowOf(show),
    state: voteState(show, now),
    voteOn: show.voteOn,
    closedByBand: !!show.closedAt,
    ballotLocked: ballotLocked(show, now),
    picked: !!show.songIds,
    ballot: ballotNow,
    // Most votes first.
    results,
    // The fan pick keeps its place in the band's order; the page draws that row its own way.
    // With voting off it's hidden. Switching back on keeps its old spot, unless the setlist was
    // edited meanwhile; then it goes at the end.
    setlist: show.setlist.flatMap((id) => {
      if (id !== FAN_PICK) return byId.get(id) ?? [];
      return show.voteOn ? [{ id, title: 'Fan pick' }] : [];
    }),
    songs,
    votes,
    // count(*) always returns one row.
    visits: visits[0].n,
  };
}

// Generous: even a long night is well under this.
const MAX_SETLIST = 40;

export type ShowChange =
  | { kind: 'songs'; songIds: number[] }
  | { kind: 'setlist'; songIds: number[] }
  | { kind: 'voteOpens'; before: number }
  | { kind: 'voteEnds'; at: string | null }
  | { kind: 'close'; closed: boolean }
  | { kind: 'voteOn'; on: boolean };

export async function changeShow(eventId: string, change: ShowChange, now: Date): Promise<Result> {
  const show = await getShow(eventId);
  if (!show) return { ok: false, error: "We couldn't find that show." };
  const set = (sql: string, value: string | number | null) =>
    env.SHOWS_DB.prepare(`UPDATE shows SET ${sql} = ? WHERE id = ?`).bind(value, show.id).run();

  if (change.kind === 'songs') {
    // Allowed mid-vote. Votes for a song taken off are cleared, so those phones can vote again;
    // added songs start at 0. Kept ballot songs stay on even if hidden since.
    if (ballotLocked(show, now)) return { ok: false, error: 'Voting’s over, so the ballot can’t change now.' };
    const active = await activeSongs();
    const ids = [...new Set(change.songIds)].filter(
      (id) => active.some((s) => s.id === id) || show.songIds?.includes(id),
    );
    if (ids.length < 2 || ids.length > MAX_SONGS) return { ok: false, error: `Pick 2 to ${MAX_SONGS} songs.` };
    const json = JSON.stringify(ids);
    await env.SHOWS_DB.batch([
      env.SHOWS_DB.prepare('UPDATE shows SET song_ids = ? WHERE id = ?').bind(json, show.id),
      env.SHOWS_DB.prepare(
        'DELETE FROM votes WHERE show_id = ? AND song_id NOT IN (SELECT value FROM json_each(?))',
      ).bind(show.id, json),
    ]);
  } else if (change.kind === 'setlist') {
    // Allowed any time, even during voting: it's only what the band plays anyway.
    // Songs the band stopped playing can stay in a set that has them. The pages don't offer them.
    const songs = await allSongs();
    const ids = [...new Set(change.songIds)].filter((id) =>
      id === FAN_PICK ? show.voteOn : songs.some((s) => s.id === id),
    );
    if (ids.length > MAX_SETLIST) return { ok: false, error: `A setlist can have up to ${MAX_SETLIST} songs.` };
    // Saved even when empty: NULL would bring the fan pick back.
    await set('setlist', JSON.stringify(ids));
  } else if (change.kind === 'voteOpens') {
    if (change.before > MAX_OPENS_BEFORE_MIN)
      return { ok: false, error: 'Voting can open up to 30 days before the show.' };
    if (!opensBeforeItCloses({ ...show, opensBefore: change.before }))
      return { ok: false, error: 'Voting has to open before it closes.' };
    await set('opens_before', change.before);
  } else if (change.kind === 'voteEnds') {
    if (change.at !== null) {
      let ends: Date;
      try {
        ends = localToDate(change.at);
      } catch {
        return { ok: false, error: "That time doesn't look right." };
      }
      // Also catches "12:00 AM" meant as midnight, which would land at the start of show day.
      if (ends < localToDate(show.startsAt)) return { ok: false, error: 'Pick a time after the show starts.' };
    }
    // If the show moved and left the two the wrong way around, the band sees the usual opening time.
    // Saving that one too keeps the old one from blocking this change or coming back later.
    const opensBefore = opensBeforeItCloses(show) ? show.opensBefore : null;
    if (!opensBeforeItCloses({ ...show, opensBefore, voteEnds: change.at }))
      return { ok: false, error: 'Voting has to close after it opens.' };
    await env.SHOWS_DB.prepare('UPDATE shows SET set_time = ?, opens_before = ? WHERE id = ?')
      .bind(change.at, opensBefore, show.id)
      .run();
  } else if (change.kind === 'voteOn') {
    await env.SHOWS_DB.prepare('UPDATE shows SET vote_on = ? WHERE id = ?')
      .bind(change.on ? 1 : 0, show.id)
      .run();
    if (change.on) {
      // The fan pick may have dropped out of a setlist edited while voting was off.
      if (!show.setlist.includes(FAN_PICK)) await set('setlist', JSON.stringify([...show.setlist, FAN_PICK]));
      // A ballot straight away, so the band can look it over and swap songs before it opens.
      if (!show.songIds) await fillBallot(show);
    }
  } else {
    await set('closed_at', change.closed ? new Date().toISOString() : null);
  }
  return { ok: true };
}

export async function allSongs(): Promise<Song[]> {
  const { results } = await env.SHOWS_DB.prepare('SELECT id, title, active FROM songs ORDER BY title').all<{
    id: number;
    title: string;
    active: number;
  }>();
  return results.map((s) => ({ ...s, active: !!s.active }));
}

export async function addSong(title: string): Promise<Result> {
  const clean = title.replace(/\s+/g, ' ').trim();
  if (!clean || clean.length > MAX_SUGGESTION) return { ok: false, error: 'Type a song title.' };
  const { meta } = await env.SHOWS_DB.prepare('INSERT OR IGNORE INTO songs (title) VALUES (?)').bind(clean).run();
  if (!meta.changes) return { ok: false, error: "That song's already on the list." };
  return { ok: true };
}

export async function renameSong(id: number, title: string): Promise<Result> {
  const clean = title.replace(/\s+/g, ' ').trim();
  if (!clean || clean.length > MAX_SUGGESTION) return { ok: false, error: 'Type a song title.' };
  const { meta } = await env.SHOWS_DB.prepare('UPDATE OR IGNORE songs SET title = ? WHERE id = ?')
    .bind(clean, id)
    .run();
  if (!meta.changes) return { ok: false, error: "That song's already on the list." };
  return { ok: true };
}

export async function setSongActive(id: number, active: boolean): Promise<Result> {
  await env.SHOWS_DB.prepare('UPDATE songs SET active = ? WHERE id = ?')
    .bind(active ? 1 : 0, id)
    .run();
  return { ok: true };
}

// ---- Demo (vite dev only) ----------------------------------------------------------------

type DemoMoment = 'early' | 'open' | 'ending' | 'closed' | 'over';

// A pretend "now" for the demo bar, relative to the show.
export function demoTime(show: ShowTimes, moment: DemoMoment) {
  const { opensAt, closesAt } = voteWindow(show);
  const hour = 60 * 60_000;
  if (moment === 'early') return new Date(opensAt.getTime() - 2 * hour);
  if (moment === 'open') return new Date(Math.max(opensAt.getTime(), closesAt.getTime() - hour));
  if (moment === 'ending') return new Date(closesAt.getTime() - 20_000);
  if (moment === 'closed') return new Date(closesAt.getTime() + 5 * 60_000);
  return new Date(localToDate(`${show.startsAt.slice(0, 10)}T12:00`).getTime() + 24 * hour);
}

const FAKE_SUGGESTIONS = [
  'Konstantine',
  'konstantine!!',
  'Seventeen Forever',
  'The Anthem',
  'All the Small Things',
  'all the small things',
  'Helena',
  'Konstantine',
  'Stacy’s Mom',
];

export async function demoShow(eventId: string) {
  if (!import.meta.env.DEV) throw new Error('Demo only.');
  return getShow(eventId);
}

// The demo bar's buttons: forget this phone's vote, add a crowd of pretend fans, or wipe
// the show (votes, suggestions, visits, picked songs, closing time, Close).
export async function demoAction(eventId: string, device: string, action: 'clear' | 'crowd' | 'reset') {
  if (!import.meta.env.DEV) throw new Error('Demo only.');
  const show = await getShow(eventId);
  if (!show) return;
  if (action === 'reset') {
    await env.SHOWS_DB.batch([
      ...['votes', 'suggestions', 'visits'].map((t) =>
        env.SHOWS_DB.prepare(`DELETE FROM ${t} WHERE show_id = ?`).bind(show.id),
      ),
      env.SHOWS_DB.prepare('UPDATE shows SET song_ids = NULL, set_time = NULL, closed_at = NULL WHERE id = ?').bind(
        show.id,
      ),
    ]);
    return;
  }
  if (action === 'clear') {
    await env.SHOWS_DB.batch(
      ['votes', 'suggestions', 'visits'].map((t) =>
        env.SHOWS_DB.prepare(`DELETE FROM ${t} WHERE show_id = ? AND device = ?`).bind(show.id, device),
      ),
    );
    return;
  }
  const songs = await ballot(show, 'open');
  const weights = songs.map(() => Math.random() ** 2);
  const total = weights.reduce((a, b) => a + b, 0);
  const pickSong = () => {
    let r = Math.random() * total;
    return songs.find((_, i) => (r -= weights[i]) <= 0) ?? songs[0];
  };
  const stmts: D1PreparedStatement[] = [];
  for (let i = 0; i < 25; i++) {
    const fan = `demo-${crypto.randomUUID()}`;
    const source = Math.random() < 0.8 ? 'qr' : Math.random() < 0.5 ? 'ig' : null;
    stmts.push(
      env.SHOWS_DB.prepare('INSERT INTO visits (show_id, device, source) VALUES (?, ?, ?)').bind(show.id, fan, source),
    );
    if (songs.length && Math.random() < 0.85)
      stmts.push(
        env.SHOWS_DB.prepare('INSERT INTO votes (show_id, device, song_id, source) VALUES (?, ?, ?, ?)').bind(
          show.id,
          fan,
          pickSong().id,
          source,
        ),
      );
    if (Math.random() < 0.35) {
      const text = FAKE_SUGGESTIONS[Math.floor(Math.random() * FAKE_SUGGESTIONS.length)];
      stmts.push(
        env.SHOWS_DB.prepare('INSERT INTO suggestions (show_id, device, text, key) VALUES (?, ?, ?, ?)').bind(
          show.id,
          fan,
          text,
          suggestionKey(text),
        ),
      );
    }
  }
  await env.SHOWS_DB.batch(stmts);
}
