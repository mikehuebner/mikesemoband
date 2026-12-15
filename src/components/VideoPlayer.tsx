// A YouTube video that loads only its thumbnail until someone presses play. A real embed
// pulls in about a megabyte of YouTube's scripts each, which would slow the home page.
import { Play } from 'lucide-react';
import { useState } from 'react';

import { embedUrl, thumbnailUrl } from '@/lib/videos';

export function VideoPlayer({ youtubeId, title }: { youtubeId: string; title: string }) {
  const [playing, setPlaying] = useState(false);

  if (playing)
    return (
      <iframe
        src={embedUrl(youtubeId)}
        title={title}
        // The play button it replaces had focus; keep keyboard users on the video.
        autoFocus
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        className="aspect-video w-full bg-ink"
      />
    );

  return (
    <button
      type="button"
      aria-label={`Play ${title}`}
      onClick={() => setPlaying(true)}
      className="group relative block aspect-video w-full overflow-hidden bg-ink"
    >
      <img
        src={thumbnailUrl(youtubeId)}
        alt=""
        width={480}
        height={360}
        loading="lazy"
        className="size-full object-cover"
      />
      <span className="absolute inset-0 grid place-items-center">
        <span className="grid size-16 place-items-center rounded-full border-2 border-ink bg-background shadow-[4px_4px_0_rgba(0,0,0,.45)] transition-transform group-hover:scale-110 group-focus-visible:scale-110 motion-reduce:transition-none">
          <Play className="ml-1 size-7 fill-current" />
        </span>
      </span>
    </button>
  );
}
