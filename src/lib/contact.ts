// Booking form contract, shared by the form (BookingForm.tsx) and the server
// (src/server/contact.ts) so the limits and choices can't drift. Keep it free
// of DOM and Workers APIs.
import { z } from 'zod'

export const LIMITS = {
  when: 100,
  where: 150,
  message: 5000,
  name: 100,
  email: 254,
} as const

// key (what's sent and stored) → label (what people, the inbox and Linear see).
// Change the labels freely, the keys only with the stored data in mind.
export const KIND = {
  venue: 'Venue or bar show',
  emonight: 'Emo night',
  party: 'Private party',
  corporate: 'Corporate event',
  wedding: 'Wedding',
  other: 'Something else',
  hi: 'Just saying hi',
} as const
export type Kind = keyof typeof KIND

/** Turnstile's action name: the server only accepts tokens minted for this form. */
export const TURNSTILE_ACTION = 'booking'

/** "Just saying hi" skips the when/where questions. */
export const isGig = (kind: Kind | '') => kind !== '' && kind !== 'hi'
/** A gig can be just a date and a place; these need words. */
export const needsMessage = (kind: Kind | '') => kind === 'hi' || kind === 'other'

export type ContactInput = {
  kind: Kind | ''
  when: string
  where: string
  message: string
  name: string
  email: string
}
export type ContactField = keyof ContactInput
type ContactErrors = Partial<Record<ContactField, string>>

/** What the form POSTs to /api/contact. `website` is the honeypot: people leave it empty. */
export type ContactRequest = ContactInput & { token: string; website?: string }

/** What /api/contact answers. `fields` comes back with a 422. */
export type ContactResponse =
  | { ok: true }
  | { ok: false; error: string; fields?: ContactErrors }

// Deliberately loose: the real check is whether a reply arrives.
// Brackets, quotes and control characters would break the reply-to header.
const EMAIL = /^[^\s@<>"\u0000-\u001f\u007f]+@[^\s@<>"\u0000-\u001f\u007f]+\.[^\s@<>"\u0000-\u001f\u007f]+$/
const CONTROL = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/
const under = (max: number) => `Keep it under ${max} characters.`
// These end up in the email subject, so no line breaks or control characters.
const line = (max: number) =>
  z
    .string()
    .trim()
    .max(max, under(max))
    .refine((v) => !CONTROL.test(v), 'Keep it to one line.')

const kinds = Object.keys(KIND) as [Kind, ...Kind[]]

/** The form's live validation (TanStack Form) and the server's check. Errors carry the copy people see. */
export const contactSchema = z
  .object({
    kind: z.enum(kinds, 'Pick one to keep going.'),
    when: line(LIMITS.when),
    where: line(LIMITS.where),
    message: z
      .string()
      .trim()
      .max(LIMITS.message, under(LIMITS.message)),
    name: line(LIMITS.name).min(1, 'Add your name.'),
    email: z
      .string('Use a real email address so we can write back.')
      .trim()
      .max(LIMITS.email, 'Use a real email address so we can write back.')
      .regex(EMAIL, 'Use a real email address so we can write back.'),
  })
  // `when` runs it even while other fields are wrong, so the message error
  // shows on step 2 without waiting for name and email.
  .check(
    z.refine(
      // `when` runs this even if message failed its type check, so skip non-strings.
      (d) =>
        !needsMessage(d.kind) ||
        typeof d.message !== 'string' ||
        !!d.message.trim(),
      {
        message: 'Write us a quick message.',
        path: ['message'],
        when: () => true,
      },
    ),
  )
  // Drop when/where left over from an earlier pass through the form.
  .transform((d) => (isGig(d.kind) ? d : { ...d, when: '', where: '' }))

export function validateContact(raw: unknown) {
  const parsed = contactSchema.safeParse(raw)
  if (parsed.success)
    return { data: parsed.data, errors: {}, valid: true } as const
  // One message per field, the first rule it broke.
  const errors: ContactErrors = {}
  for (const issue of parsed.error.issues)
    errors[issue.path[0] as ContactField] ??= issue.message
  return { data: undefined, errors, valid: false } as const
}

/** One line for the email subject and Linear title: "Private party · Sat March 14 · Ballard · Ada". */
export function briefTitle(d: ContactInput) {
  return [d.kind && KIND[d.kind], d.when, d.where, d.name]
    .filter(Boolean)
    .join(' · ')
}

/** The answers as "Label: value" lines, skipping the blank ones. */
export function briefLines(d: ContactInput) {
  return [
    ['What', d.kind && KIND[d.kind]],
    ['When', d.when],
    ['Where', d.where],
  ]
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${v}`)
}
