// POST /api/contact: same-origin check → rate limit → honeypot → validation → Turnstile → D1 → email (inbox + Linear).
// GET  /api/contact: the public Turnstile site key, so dev (.dev.vars test key) and prod keys
// live in Worker config instead of the build.
import { env } from 'cloudflare:workers';

import {
  briefLines,
  briefTitle,
  TURNSTILE_ACTION,
  validateContact,
  type ContactRequest,
  type ContactResponse,
} from '@/lib/contact';
import { site } from '@/lib/site';

const MAX_BODY = 16_384; // characters; LIMITS plus a 2 KB Turnstile token fit easily
const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

const json = (body: unknown, status = 200, headers: HeadersInit = {}) =>
  Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', ...headers },
  });
const fail = (status: number, error: string, extra?: Partial<ContactResponse>) =>
  json({ ok: false, error, ...extra } satisfies ContactResponse, status);

export const siteKey = () => json({ siteKey: env.TURNSTILE_SITE_KEY });

export async function sendMessage(request: Request): Promise<Response> {
  // Browsers always send Origin on a POST fetch; refuse other sites' pages posting here.
  const url = new URL(request.url);
  const origin = request.headers.get('Origin');
  if (origin !== null && origin !== url.origin) return fail(403, 'Cross-origin requests are not allowed.');

  const ip = request.headers.get('CF-Connecting-IP') ?? '';
  // Approximate and per Cloudflare location; Turnstile is the real gate, this caps bursts.
  const { success: underLimit } = await env.CONTACT_LIMITER.limit({
    key: `contact:${ip}`,
  });
  if (!underLimit) return fail(429, 'Too many messages. Try again in a minute.');

  if (!request.headers.get('Content-Type')?.includes('application/json')) return fail(415, 'Send JSON.');
  // Turn away an oversized body before reading it into memory. Content-Length is
  // in bytes and UTF-8 takes up to 4 per character; the length check after
  // reading still catches a missing or wrong header.
  if (Number(request.headers.get('Content-Length')) > MAX_BODY * 4) return fail(413, 'That message is too long.');
  const text = await request.text();
  if (text.length > MAX_BODY) return fail(413, 'That message is too long.');
  let body: Partial<ContactRequest>;
  try {
    body = JSON.parse(text);
  } catch {
    return fail(400, 'Malformed request.');
  }
  if (typeof body !== 'object' || body === null) return fail(400, 'Malformed request.');

  // Honeypot filled: answer like a success so the bot learns nothing, but send nothing.
  if (typeof body.website === 'string' && body.website.trim() !== '') {
    console.warn('contact: honeypot filled, message dropped');
    return json({ ok: true } satisfies ContactResponse);
  }

  // Validate before siteverify so a typo doesn't burn the visitor's single-use token.
  const { data, errors, valid } = validateContact(body);
  if (!valid) return fail(422, 'Check the highlighted fields.', { fields: errors });

  const token = typeof body.token === 'string' ? body.token : '';
  if (!token || token.length > 2048) return fail(403, 'Finish the "are you human" check and try again.');
  if (!(await verifyTurnstile(token, ip, url.hostname)))
    return fail(403, 'The "are you human" check failed. Try again.');

  // Save first, then email, so every message is on record. If D1 is down, email alone
  // still counts as sent. If no email goes out, the visitor is told to write to us
  // directly: nobody reads the table day to day.
  const id = crypto.randomUUID();
  const country = typeof request.cf?.country === 'string' ? request.cf.country : null;
  const { name, email, message, ...answers } = data;
  const saved = await env.DB.prepare(
    'INSERT INTO messages (id, name, email, message, country, answers) VALUES (?, ?, ?, ?, ?, ?)',
  )
    .bind(id, name, email, message, country, JSON.stringify(answers))
    .run()
    .then(() => true)
    .catch((error: unknown) => {
      console.error('contact: save failed', errorText(error));
      return false;
    });

  // One copy to the band's inbox, one to Linear's intake address (the subject becomes the
  // issue title, the body its description). Sender details go first: Linear drops
  // everything after a "--" signature line.
  const emailText = [
    `From: ${name} <${email}>`,
    `Sent from ${url.host} (${country ?? 'unknown country'}) • Message ID: ${id}`,
    '',
    ...briefLines(data),
    '',
    message || '(no message)',
  ].join('\n');
  const title = briefTitle(data);
  const send = async (label: string, to: string, subject: string) => {
    try {
      await env.EMAIL.send({
        from: { email: env.CONTACT_FROM, name: `${site.name} website` },
        to,
        replyTo: { email, name },
        subject,
        text: emailText,
      });
      return null;
    } catch (error) {
      console.error(`contact: ${label} send failed`, errorText(error));
      return `${label}: ${errorText(error)}`;
    }
  };
  const sendErrors = (
    await Promise.all([
      send('inbox', env.CONTACT_TO, `Booking form: ${title}`),
      send('linear', env.LINEAR_INTAKE, title),
    ])
  ).filter((error) => error !== null);
  // 'failed' only when no copy went out; a partial failure stays 'sent' with the reason in error.
  const delivered = sendErrors.length < 2;

  if (saved) {
    await env.DB.prepare('UPDATE messages SET status = ?, error = ? WHERE id = ?')
      .bind(delivered ? 'sent' : 'failed', sendErrors.join('; ') || null, id)
      .run()
      .catch((error: unknown) => console.error('contact: status update failed', id, errorText(error)));
  }
  if (!delivered) return fail(502, `Couldn't reach the band right now. Email ${site.bookingEmail} instead.`);
  return json({ ok: true } satisfies ContactResponse);
}

function errorText(error: unknown) {
  if (!(error instanceof Error)) return String(error);
  const code = 'code' in error ? String(error.code) : '';
  return [code, error.message].filter(Boolean).join(': ');
}

// Cloudflare's always-pass test secret (.dev.vars). Its responses carry hostname
// "example.com" and no action, so the checks below can't apply.
const TEST_SECRET = '1x0000000000000000000000000000000AA';

// The token must be for this form (action) and minted on the page this request came
// from (hostname), so a token from localhost or another site can't be replayed here.
async function verifyTurnstile(token: string, ip: string, hostname: string) {
  const secret = env.TURNSTILE_SECRET_KEY;
  try {
    const res = await fetch(SITEVERIFY, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret,
        response: token,
        ...(ip && { remoteip: ip }),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`siteverify ${res.status}`);
    const result = await res.json<{
      success: boolean;
      action?: string;
      hostname?: string;
      'error-codes'?: string[];
    }>();
    if (!result.success) {
      console.warn('contact: turnstile rejected', result['error-codes']);
      return false;
    }
    if (secret !== TEST_SECRET && (result.action !== TURNSTILE_ACTION || result.hostname !== hostname)) {
      console.warn('contact: turnstile mismatch', result.action, result.hostname);
      return false;
    }
    return true;
  } catch (error) {
    console.error('contact: siteverify unreachable', errorText(error));
    return false;
  }
}
