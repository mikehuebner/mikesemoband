import { createFileRoute } from '@tanstack/react-router'
import { sendMessage, siteKey } from '#/server/contact'

export const Route = createFileRoute('/api/contact')({
  server: {
    handlers: {
      GET: () => siteKey(),
      POST: ({ request }) => sendMessage(request),
      ANY: () =>
        new Response(null, { status: 405, headers: { Allow: 'GET, POST' } }),
    },
  },
})
