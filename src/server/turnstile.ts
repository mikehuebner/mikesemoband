// Server half of the "are you human" check (client half: src/lib/turnstile.ts).
import { env } from 'cloudflare:workers';

const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
// Cloudflare's always-pass test secret (.dev.vars). Its responses carry hostname
// "example.com" and no action, so the checks below can't apply.
const TEST_SECRET = '1x0000000000000000000000000000000AA';

export function errorText(error: unknown) {
  if (!(error instanceof Error)) return String(error);
  const code = 'code' in error ? String(error.code) : '';
  return [code, error.message].filter(Boolean).join(': ');
}

// The token must be for this form (action) and minted on the page this request came
// from (hostname), so a token from localhost or another site can't be replayed here.
export async function verifyTurnstile(
  token: string,
  { ip, hostname, action }: { ip: string; hostname: string; action: string },
) {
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
      console.warn(`turnstile(${action}): rejected`, result['error-codes']);
      return false;
    }
    if (secret !== TEST_SECRET && (result.action !== action || result.hostname !== hostname)) {
      console.warn(`turnstile(${action}): mismatch`, result.action, result.hostname);
      return false;
    }
    return true;
  } catch (error) {
    console.error(`turnstile(${action}): siteverify unreachable`, errorText(error));
    return false;
  }
}
