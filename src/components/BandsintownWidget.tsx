import { useEffect, useRef } from 'react';

import { site } from '@/lib/site';

const SCRIPT_SRC = 'https://widgetv3.bandsintown.com/main.min.js';

// Embed code from Bandsintown for Artists. The app ID is Bandsintown's public
// widget ID (meant to be in page HTML), not the private API key.
// The ticket button sits on yellow highlighter in both themes, so its text
// stays a fixed dark ink rather than following --ink.
const WIDGET_HTML = `<a class="bit-widget-initializer"
  data-artist-name="id_${site.bandsintownId}"
  data-display-limit="5"
  data-play-my-city-position="hidden"
  data-play-my-city-alignment="center"
  data-play-my-city-header-text="Want us to play somewhere? Reach out!"
  data-play-my-city-no-events-header-text="Nothing booked right now. Check back soon!"
  data-follow-section-position="bottom"
  data-follow-section-header-text="Get alerts when we play near you"
  data-follow-section-cta-text="Follow us"
  data-app-id="41384daa2307b7243926758f576d7aab"
  data-display-details="false"
  data-display-lineup="true"
  data-display-start-time="true"
  data-social-share-icon="false"
  data-background-color="rgba(0,0,0,0)"
  data-text-color="var(--ink)"
  data-separator-color="var(--rule)"
  data-link-color="var(--highlighter)"
  data-link-text-color="var(--print-ink)"></a>`;

// `hideEventId`: leave one show out of the list (the vote page hides the show being voted on).
export function BandsintownWidget({ hideEventId }: { hideEventId?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = ref.current;
    if (!container) return;
    // The widget script scans the page for initializers when it runs, so add
    // a fresh copy on each mount (client-side navigation included).
    container.innerHTML = WIDGET_HTML;
    const script = document.createElement('script');
    script.src = SCRIPT_SRC;
    script.charset = 'utf-8';
    container.appendChild(script);
    return () => {
      container.innerHTML = '';
    };
  }, []);

  // React never renders children here, so the widget can change this DOM freely.
  // styles.css restyles the widget through this id.
  // Each show in the widget links to bandsintown.com/e/<event id>. Digits only, so nothing
  // odd can get into the CSS.
  const hide = hideEventId?.replace(/\D/g, '');
  return (
    <>
      {hide && <style>{`#bandsintown-shows a.bit-event[href*="/e/${hide}?"] { display: none; }`}</style>}
      <div ref={ref} id="bandsintown-shows" />
    </>
  );
}
