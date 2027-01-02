// What the band's app (the mixery-business repo, src/model/website.ts) sends and gets at
// /backstage/sync: its changes since last time go in, and every show and song comes back.
import { env } from 'cloudflare:workers';
import { z } from 'zod';

import { CLOSES_AFTER_START_MS, localDateTime, localToDate, MAX_SUGGESTION, voteWindow } from '@/lib/vote';
import {
  addSong,
  allSongs,
  changeShow,
  listShows,
  renameSong,
  setSongActive,
  type Show,
  type ShowChange,
} from '@/server/vote';

const MINUTE = 60_000;
const songIds = z.array(z.int()).max(200);

// Only what changed is sent, so two people editing different things don't undo each other.
export const appChanges = z.object({
  songs: z
    .array(
      z.object({
        // A song the app just added has its own temporary id here. The reply says which one it became.
        id: z.int(),
        isNew: z.boolean(),
        title: z.string().max(200).optional(),
        active: z.boolean().optional(),
      }),
    )
    .max(200),
  shows: z
    .array(
      z.object({
        id: z.string().regex(/^\d{1,32}$/),
        voteOn: z.boolean().optional(),
        // Minutes before the show starts.
        opensBefore: z.int().optional(),
        // Minutes after the show starts.
        closesAfter: z.int().min(0).max(1440).optional(),
        ballot: songIds.optional(),
        setlist: songIds.optional(),
        closedByBand: z.boolean().optional(),
      }),
    )
    .max(200),
});
type AppChanges = z.infer<typeof appChanges>;

const openingOf = (show: Show) => Math.round((startOf(show) - voteWindow(show).opensAt.getTime()) / MINUTE);
const startOf = (show: Show) => localToDate(show.startsAt).getTime();

async function applySongs(songs: AppChanges['songs'], refused: string[]) {
  const newIds = new Map<number, number>();
  for (const { id, isNew, title, active } of songs) {
    let real: number | null = id;
    if (isNew) {
      const clean = (title ?? '').replace(/\s+/g, ' ').trim();
      // A title that's already there keeps its song, so sending the same new song twice is fine.
      const added = await addSong(clean);
      real = await env.SHOWS_DB.prepare('SELECT id FROM songs WHERE title = ?').bind(clean).first<number>('id');
      if (real === null) {
        if (!added.ok) refused.push(added.error);
        continue;
      }
      newIds.set(id, real);
    } else if (title !== undefined) {
      const renamed = await renameSong(id, title);
      if (!renamed.ok) refused.push(renamed.error);
    }
    if (active !== undefined) await setSongActive(real, active);
  }
  return newIds;
}

// In the order the band would do it: a later closing time first, because it can unlock the ballot.
// An earlier opening goes before that, so the vote never has to close before it opens on the way.
function stepsOf(change: AppChanges['shows'][number], show: Show, newIds: Map<number, number>): ShowChange[] {
  const real = (ids: number[]) => ids.map((id) => newIds.get(id) ?? id);
  const { opensBefore, closesAfter, voteOn, ballot, setlist, closedByBand } = change;
  const steps: ShowChange[] = [];
  const opening: ShowChange[] = opensBefore === undefined ? [] : [{ kind: 'voteOpens', before: opensBefore }];
  const opensEarlier = opensBefore !== undefined && opensBefore > openingOf(show);
  if (opensEarlier) steps.push(...opening);
  if (closesAfter !== undefined) {
    const after = closesAfter * MINUTE;
    // The usual time is saved as no time, so it moves along if the show does.
    const at = after === CLOSES_AFTER_START_MS ? null : localDateTime(new Date(startOf(show) + after));
    steps.push({ kind: 'voteEnds', at });
  }
  if (!opensEarlier) steps.push(...opening);
  if (voteOn !== undefined) steps.push({ kind: 'voteOn', on: voteOn });
  if (ballot !== undefined) steps.push({ kind: 'songs', songIds: real(ballot) });
  if (setlist !== undefined) steps.push({ kind: 'setlist', songIds: real(setlist) });
  if (closedByBand !== undefined) steps.push({ kind: 'close', closed: closedByBand });
  return steps;
}

export async function syncApp(changes: AppChanges, now: Date) {
  const refused: string[] = [];
  const newIds = await applySongs(changes.songs, refused);
  if (changes.shows.length > 0) {
    const shows = await listShows();
    for (const change of changes.shows) {
      const show = shows.find(({ id }) => id === change.id);
      if (!show) {
        refused.push("We couldn't find that show.");
        continue;
      }
      for (const step of stepsOf(change, show, newIds)) {
        const done = await changeShow(show.id, step, now);
        if (!done.ok) refused.push(done.error);
      }
    }
  }

  const [shows, songs, votes, asked] = await Promise.all([
    listShows(),
    allSongs(),
    env.SHOWS_DB.prepare('SELECT show_id, song_id, count(*) AS n FROM votes GROUP BY show_id, song_id').all<{
      show_id: string;
      song_id: number;
      n: number;
    }>(),
    env.SHOWS_DB.prepare(
      'SELECT show_id, min(text) AS title, count(*) AS n FROM suggestions GROUP BY show_id, key ORDER BY n DESC, title',
    ).all<{ show_id: string; title: string; n: number }>(),
  ]);
  return {
    shows: shows.map((show) => ({
      id: show.id,
      voteOn: show.voteOn,
      opensBefore: openingOf(show),
      closesAfter: Math.round((voteWindow(show).closesAt.getTime() - startOf(show)) / MINUTE),
      closedByBand: !!show.closedAt,
      ballot: (show.songIds ?? []).map((id) => ({
        id,
        votes: votes.results.find((row) => row.show_id === show.id && row.song_id === id)?.n ?? 0,
      })),
      setlist: show.setlist,
      suggestions: asked.results
        .filter((row) => row.show_id === show.id)
        .map(({ title, n }) => ({ title: title.slice(0, MAX_SUGGESTION), count: n })),
    })),
    songs,
    newIds: [...newIds].map(([from, to]) => ({ from, to })),
    refused: [...new Set(refused)],
  };
}
