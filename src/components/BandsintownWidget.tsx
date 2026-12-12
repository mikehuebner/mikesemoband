import { useEffect, useRef } from 'react'

const SCRIPT_SRC = 'https://widgetv3.bandsintown.com/main.min.js'

// Embed code from Bandsintown for Artists. The app ID is Bandsintown's public
// widget ID (meant to be in page HTML), not the private API key.
const WIDGET_HTML = `<a class="bit-widget-initializer"
  data-artist-name="id_15679172"
  data-display-limit="5"
  data-play-my-city-position="bottom"
  data-play-my-city-alignment="center"
  data-play-my-city-header-text="Want us to play somewhere? Reach out!"
  data-app-id="41384daa2307b7243926758f576d7aab"
  data-display-details="false"
  data-display-lineup="true"
  data-display-start-time="true"
  data-social-share-icon="true"></a>`

export function BandsintownWidget() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = ref.current
    if (!container) return
    // The widget script scans the page for initializers when it runs, so add
    // a fresh copy on each mount (client-side navigation included).
    container.innerHTML = WIDGET_HTML
    const script = document.createElement('script')
    script.src = SCRIPT_SRC
    script.charset = 'utf-8'
    container.appendChild(script)
    return () => {
      container.innerHTML = ''
    }
  }, [])

  // React never renders children here, so the widget can change this DOM freely.
  return <div ref={ref} />
}
