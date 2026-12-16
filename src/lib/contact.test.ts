// The booking rules both the form and the server rely on. Run: pnpm test
import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { validateContact, type ContactInput } from './contact.ts';

const gig: ContactInput = {
  kind: 'party',
  when: 'Sat March 14',
  where: 'Ballard',
  message: '',
  name: 'Ada',
  email: 'ada@example.com',
};
const errorsFor = (changes: Partial<ContactInput>) => validateContact({ ...gig, ...changes }).errors;

test('a gig needs only when, where, name and email', () => {
  assert.equal(validateContact(gig).valid, true);
});

test('a gig needs a when and a where', () => {
  assert.deepEqual(Object.keys(errorsFor({ when: ' ', where: '' })), ['when', 'where']);
});

test('"Just saying hi" skips when/where but needs a real message', () => {
  assert.deepEqual(Object.keys(errorsFor({ kind: 'hi', when: '', where: '' })), ['message']);
  const hi = validateContact({
    ...gig,
    kind: 'hi',
    message: 'Love the Taking Back Sunday set!',
  });
  assert.equal(hi.valid, true);
  // Left over from picking a gig first, then switching to "hi".
  assert.equal(hi.data?.when, '');
});

test('no more than two links', () => {
  const two = 'https://a.example and www.b.example';
  assert.equal(errorsFor({ message: two }).message, undefined);
  assert.ok(errorsFor({ message: `${two} and http://c.example` }).message);
});

test('names and emails stay on one line', () => {
  assert.ok(errorsFor({ name: 'Ada\nBcc: spam@example.com' }).name);
  assert.ok(errorsFor({ email: 'ada@example.com\r\nBcc: x@y.z' }).email);
  assert.ok(errorsFor({ email: 'not-an-email' }).email);
});

test('unknown kinds are rejected', () => {
  assert.ok(errorsFor({ kind: 'rave' as ContactInput['kind'] }).kind);
});
