import { createFileRoute } from '@tanstack/react-router';

import { servePhoto } from '@/server/photos';

export const Route = createFileRoute('/img/$id')({
  server: {
    handlers: {
      GET: ({ request, params }) => servePhoto(request, params.id),
    },
  },
});
