// Checks every backstage write runs before doing anything.
import { getCookie, getRequest, getRequestHeader } from '@tanstack/react-start/server';

import { requireBand } from '@/server/vote';

// Refuse writes posted from other sites' pages.
export function sameOrigin() {
  const request = getRequest();
  const origin = request.headers.get('Origin');
  const site = request.headers.get('Sec-Fetch-Site');
  if ((origin !== null && origin !== new URL(request.url).origin) || (site !== null && site !== 'same-origin'))
    throw new Error('Cross-origin requests are not allowed.');
}

// Access adds the header only on paths it protects (/backstage). Backstage's own data calls go
// to /_serverFn, which fans use too, so there the same signed token comes from Access's
// domain-wide cookie. requireBand verifies it either way.
export const band = () => requireBand(getRequestHeader('Cf-Access-Jwt-Assertion') ?? getCookie('CF_Authorization'));
