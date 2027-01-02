// Run: pnpm test
import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import {
  ballotLocked,
  formatTime,
  localDay,
  localToDate,
  opensBeforeItCloses,
  pickShow,
  randomPicks,
  suggestionKey,
  voteState,
  voteWindow,
  voteWinners,
} from './vote.ts';

const at = (iso: string) => new Date(iso);

test('voteWinners keeps each show’s top song, with ties, in any row order', () => {
  const row = (showId: string, title: string, n: number) => ({ showId, venue: 'V', startsAt: '2027-01-09', title, n });
  assert.deepEqual(voteWinners([]), []);
  const winners = voteWinners([
    row('a', 'Helena', 2),
    row('b', 'Dammit', 1),
    row('a', 'Ocean Avenue', 5),
    row('b', 'Helena', 4),
    row('a', 'The Anthem', 5),
  ]);
  assert.deepEqual(
    winners.map((w) => [w.showId, w.titles, w.votes]),
    [
      ['a', ['Ocean Avenue', 'The Anthem'], 5],
      ['b', ['Helena'], 4],
    ],
  );
});

test('localToDate reads Pacific wall-clock time, across daylight saving', () => {
  assert.equal(localToDate('2027-01-09T15:00:00').toISOString(), '2027-01-09T23:00:00.000Z'); // PST
  assert.equal(localToDate('2027-07-04T20:00').toISOString(), '2027-07-05T03:00:00.000Z'); // PDT
  assert.equal(localToDate('2027-03-14T03:30').toISOString(), '2027-03-14T10:30:00.000Z'); // just after spring forward
  assert.throws(() => localToDate('Jan 9'));
});

test('localDay is the Pacific date, not the UTC one', () => {
  assert.equal(localDay(at('2027-01-10T05:00:00Z')), '2027-01-09'); // 9pm Pacific
});

// The real first show: Sunset Tavern, 3pm.
const show = { startsAt: '2027-01-09T15:00:00', voteOn: true };

test('window: opens 2 h before the show, closes an hour in, or at the time the band picked', () => {
  const { opensAt, closesAt } = voteWindow(show);
  assert.equal(opensAt.toISOString(), '2027-01-09T21:00:00.000Z'); // 1pm
  assert.equal(closesAt.toISOString(), '2027-01-10T00:00:00.000Z'); // Jan 9, 4pm
  // A picked time moves only the cutoff, earlier or later than the default.
  const late = voteWindow({ ...show, voteEnds: '2027-01-09T17:15' });
  assert.equal(late.opensAt.toISOString(), opensAt.toISOString());
  assert.equal(late.closesAt.toISOString(), '2027-01-10T01:15:00.000Z'); // 5:15pm
  assert.equal(
    voteWindow({ ...show, voteEnds: '2027-01-09T15:30' }).closesAt.toISOString(),
    '2027-01-09T23:30:00.000Z',
  ); // 3:30pm
  // Saved for the old date of a show that moved later: back to the default.
  assert.equal(voteWindow({ ...show, voteEnds: '2027-01-02T16:00' }).closesAt.toISOString(), closesAt.toISOString());
});

test('window: opens when the band picked, which moves along with the show', () => {
  const opens = (times: object) => voteWindow({ ...show, ...times }).opensAt.toISOString();
  assert.equal(opens({ opensBefore: 24 * 60 }), '2027-01-08T23:00:00.000Z'); // Jan 8, 3pm
  assert.equal(opens({ opensBefore: 0 }), '2027-01-09T23:00:00.000Z'); // showtime
  assert.equal(opens({ opensBefore: -30 }), '2027-01-09T23:30:00.000Z'); // 30 min in
  assert.equal(opens({ opensBefore: 30, startsAt: '2027-01-16T15:00:00' }), '2027-01-16T22:30:00.000Z');
  assert.equal(opensBeforeItCloses({ ...show, opensBefore: -59 }), true);
  assert.equal(opensBeforeItCloses({ ...show, opensBefore: -60 }), false);
  // Opened 90 min in and closed 2 h in, then the show moved later: closing is back to 1 h in, so opening is too.
  const moved = { opensBefore: -90, voteEnds: '2027-01-09T17:00', startsAt: '2027-01-09T18:00:00' };
  assert.equal(opens(moved), '2027-01-10T00:00:00.000Z'); // 4pm
});

test('formatTime is the Pacific clock time', () => {
  assert.equal(formatTime(at('2027-01-09T23:30:00Z')), '3:30 PM');
});

test('voteState walks early → open → closed → over', () => {
  assert.equal(voteState(show, at('2027-01-09T20:59:59Z')), 'early');
  assert.equal(voteState(show, at('2027-01-09T21:00:00Z')), 'open');
  assert.equal(voteState(show, at('2027-01-09T23:59:59Z')), 'open');
  assert.equal(voteState(show, at('2027-01-10T00:00:00Z')), 'closed');
  assert.equal(voteState(show, at('2027-01-10T07:59:59Z')), 'closed'); // 11:59pm Pacific
  assert.equal(voteState(show, at('2027-01-10T08:00:00Z')), 'over'); // midnight Pacific
});

test('the Close button closes voting early', () => {
  assert.equal(voteState({ ...show, closedAt: '2027-01-09T21:30:00Z' }, at('2027-01-09T22:00:00Z')), 'closed');
});

test('the ballot can change until the deadline, even closed early, but not after', () => {
  const closedEarly = { ...show, closedAt: '2027-01-09T23:30:00Z' };
  assert.equal(ballotLocked(show, at('2027-01-09T23:59:59Z')), false); // 3:59pm, still open
  assert.equal(ballotLocked(closedEarly, at('2027-01-09T23:45:00Z')), false); // closed early, 3:45pm
  assert.equal(ballotLocked(closedEarly, at('2027-01-10T00:00:00Z')), true); // 4pm deadline
  assert.equal(ballotLocked({ ...show, voteEnds: '2027-01-09T23:00' }, at('2027-01-10T08:00:00Z')), true); // next day
});

test('a show with voting switched off never opens, but still ends', () => {
  const off = { ...show, voteOn: false };
  assert.equal(voteState(off, at('2027-01-08T22:59:59Z')), 'off');
  assert.equal(voteState(off, at('2027-01-09T22:00:00Z')), 'off');
  assert.equal(voteState(off, at('2027-01-10T08:00:00Z')), 'over');
});

test("pickShow: today's show, else the next one", () => {
  const shows = [{ startsAt: '2027-01-09T15:00:00' }, { startsAt: '2027-02-01T20:00:00' }];
  assert.equal(pickShow(shows, at('2027-01-09T23:30:00Z')), shows[0]); // after the show, same day
  assert.equal(pickShow(shows, at('2027-01-10T09:00:00Z')), shows[1]);
  assert.equal(pickShow(shows, at('2027-03-01T00:00:00Z')), undefined);
});

test('suggestionKey groups the same song typed differently', () => {
  assert.equal(suggestionKey('Mr. Brightside!!'), suggestionKey('  mr brightside '));
  assert.equal(suggestionKey('Sugar, We’re Goin Down'), 'sugar we re goin down');
  assert.equal(suggestionKey('Beyoncé & Jay'), 'beyonce and jay');
});

test('randomPicks takes distinct items, at most count', () => {
  const picks = randomPicks([1, 2, 3, 4, 5, 6, 7, 8], 6);
  assert.equal(picks.length, 6);
  assert.equal(new Set(picks).size, 6);
  assert.equal(randomPicks([1, 2], 6).length, 2);
});
