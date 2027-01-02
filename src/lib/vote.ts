// Show-night vote: when voting is open, and which show /vote means. Shared by the
// server (src/server/vote.ts) and the pages, so no Worker-only imports here.

// Bandsintown gives venue-local times with no zone.
// shortcut: every show is treated as Pacific; add a per-show zone if the band tours outside it.
export const TIME_ZONE = 'America/Los_Angeles';
// Voting opens two hours before the show time and closes an hour after it, unless the band picks
// other times backstage.
export const OPENS_BEFORE_MIN = 2 * 60;
export const MAX_OPENS_BEFORE_MIN = 30 * 24 * 60;
export const CLOSES_AFTER_START_MS = 60 * 60_000;
export const MAX_SONGS = 6;
// Stands in a setlist for "the song fans vote for". Song IDs start at 1, so 0 is free.
export const FAN_PICK = 0;
export const MAX_SUGGESTION = 120;
export const TURNSTILE_VOTE = 'vote';

// The things a fan can see after scanning. 'off': the band hasn't switched voting on for this show.
export type VoteState = 'off' | 'early' | 'open' | 'closed' | 'over';
// How backstage names them.
export const STATE_LABEL: Record<VoteState, string> = {
  off: 'No vote',
  early: 'Not open yet',
  open: 'Voting open',
  closed: 'Voting closed',
  over: 'Played',
};

// startsAt/voteEnds: venue-local "YYYY-MM-DDTHH:MM[:SS]". voteEnds: when voting closes, if the
// band picked a time. opensBefore: how many minutes before the show voting opens (negative: after it
// starts), if the band picked that. closedAt: set when the band taps Close.
export type ShowTimes = {
  startsAt: string;
  opensBefore?: number | null;
  voteEnds?: string | null;
  closedAt?: string | null;
};

const parts = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

// The wall-clock time in TIME_ZONE at `at`, read as if it were UTC.
function wallClock(at: number) {
  const p = Object.fromEntries(parts.formatToParts(at).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
}

// "2027-01-09T15:00:00" in TIME_ZONE → the real instant.
export function localToDate(local: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(local);
  if (!m) throw new Error(`Not a local date-time: ${local}`);
  const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0));
  // Two passes so times next to a daylight-saving switch land on the right offset.
  let t = wall - (wallClock(wall) - wall);
  t = wall - (wallClock(t) - t);
  return new Date(t);
}

// The date ("YYYY-MM-DD") it is in TIME_ZONE at `at`.
export const localDay = (at: Date) => new Date(wallClock(at.getTime())).toISOString().slice(0, 10);
// The local date-time ("YYYY-MM-DDTHH:MM") in TIME_ZONE at `at`, for <input type="datetime-local">.
export const localDateTime = (at: Date) => new Date(wallClock(at.getTime())).toISOString().slice(0, 16);

function pickedWindow({ startsAt, opensBefore, voteEnds }: ShowTimes) {
  const start = localToDate(startsAt).getTime();
  const ends = voteEnds ? localToDate(voteEnds) : null;
  return {
    opensAt: new Date(start - (opensBefore ?? OPENS_BEFORE_MIN) * 60_000),
    // A picked time before the show means Bandsintown moved the show since; fall back to the
    // default rather than close the vote early.
    closesAt: ends && ends.getTime() >= start ? ends : new Date(start + CLOSES_AFTER_START_MS),
  };
}

export function opensBeforeItCloses(show: ShowTimes) {
  const { opensAt, closesAt } = pickedWindow(show);
  return opensAt < closesAt;
}

export function voteWindow(show: ShowTimes) {
  // Backstage refuses times the wrong way around, but a show that moves can still end up with them.
  return pickedWindow(opensBeforeItCloses(show) ? show : { ...show, opensBefore: null });
}

export function voteState(show: ShowTimes & { voteOn: boolean }, now: Date): VoteState {
  if (localDay(now) > show.startsAt.slice(0, 10)) return 'over';
  if (!show.voteOn) return 'off';
  const { opensAt, closesAt } = voteWindow(show);
  if (show.closedAt || now >= closesAt) return 'closed';
  if (now < opensAt) return 'early';
  return 'open';
}

// The band can change the ballot mid-vote, and even while closed early (they may reopen), but
// not once the deadline's passed: by then the votes are final.
export function ballotLocked(show: ShowTimes, now: Date) {
  return localDay(now) > show.startsAt.slice(0, 10) || now >= voteWindow(show).closesAt;
}

// /vote goes to today's show, else the next one. `shows` sorted by startsAt.
export function pickShow<T extends { startsAt: string }>(shows: T[], now: Date): T | undefined {
  const today = localDay(now);
  return shows.find((s) => s.startsAt.slice(0, 10) >= today);
}

// What suggestions are counted by: "Mr. Brightside!!" and "mr brightside" are one song.
export const suggestionKey = (text: string) =>
  text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

// Up to `count` random picks, for shows nobody picked songs for.
export function randomPicks<T>(items: T[], count: number, random = Math.random): T[] {
  const pool = [...items];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

// Votes for one song at one show.
export type SongTally = { showId: string; venue: string; startsAt: string; title: string; n: number };
export type ShowWinner = { showId: string; venue: string; startsAt: string; titles: string[]; votes: number };

// The top song at each show, shows in the order they first appear. Ties all win.
export function voteWinners(rows: SongTally[]): ShowWinner[] {
  const byShow = new Map<string, ShowWinner>();
  for (const r of rows) {
    const best = byShow.get(r.showId);
    if (!best || r.n > best.votes)
      byShow.set(r.showId, { showId: r.showId, venue: r.venue, startsAt: r.startsAt, titles: [r.title], votes: r.n });
    else if (r.n === best.votes) best.titles.push(r.title);
  }
  return [...byShow.values()];
}

// "Thu, Jan 8, 3:00 PM" in TIME_ZONE.
export const formatWhen = (at: Date) =>
  at.toLocaleString('en-US', {
    timeZone: TIME_ZONE,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

// "3:00 PM" in TIME_ZONE.
export const formatTime = (at: Date) =>
  at.toLocaleTimeString('en-US', { timeZone: TIME_ZONE, hour: 'numeric', minute: '2-digit' });
