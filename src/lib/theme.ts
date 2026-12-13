import { useSyncExternalStore } from 'react';

// Light or dark. With nothing stored the site follows the device; a stored
// choice sets `<html data-theme>`, which styles.css's `dark` variant reads.
// Choosing the device's own theme clears the stored one, so it follows the
// device again.
export type Theme = 'light' | 'dark';

const KEY = 'theme';

// Browser chrome colours: --paper in styles.css.
const PAPER: Record<Theme, string> = { light: '#f3f1ea', dark: '#1a1917' };

// Sets data-theme and the theme-color metas: one per device theme when following
// the device, or one for the chosen theme. This is the only code that writes
// those metas; React doesn't render them, as it re-inserts its own when hydrating.
// Self-contained (no outside names), because themeScript inlines its source.
function paint(theme: Theme | null, paper: Record<Theme, string>) {
  const root = document.documentElement;
  if (theme) root.dataset.theme = theme;
  else delete root.dataset.theme;
  for (const meta of document.querySelectorAll('meta[name=theme-color]')) meta.remove();
  for (const t of theme ? [theme] : (['light', 'dark'] as const)) {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = paper[t];
    if (!theme) meta.media = `(prefers-color-scheme: ${t})`;
    document.head.appendChild(meta);
  }
}

// Inlined in <head>, so a stored theme is on before first paint.
export const themeScript = `(function(){var t;try{t=localStorage.getItem('${KEY}')}catch(e){};(${paint})(t==='light'||t==='dark'?t:null,${JSON.stringify(PAPER)})})()`;

const system = () => (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

export const currentTheme = (): Theme => {
  const t = document.documentElement.dataset.theme;
  return t === 'light' || t === 'dark' ? t : system();
};

export function setTheme(theme: Theme) {
  const follow = theme === system();
  try {
    if (follow) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, theme);
  } catch {
    // Private mode etc.: still switch for this page view.
  }
  paint(follow ? null : theme, PAPER);
}

// A choice made in another tab. Repainting changes data-theme, which `attr` sees.
function onStorage(e: StorageEvent) {
  if (e.key !== KEY) return;
  const t = e.newValue;
  paint(t === 'light' || t === 'dark' ? t : null, PAPER);
}

function subscribe(onChange: () => void) {
  const media = matchMedia('(prefers-color-scheme: dark)');
  const attr = new MutationObserver(onChange);
  media.addEventListener('change', onChange);
  attr.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  addEventListener('storage', onStorage);
  return () => {
    media.removeEventListener('change', onChange);
    attr.disconnect();
    removeEventListener('storage', onStorage);
  };
}

// The theme in use, or undefined on the server and during hydration.
export const useTheme = () => useSyncExternalStore<Theme | undefined>(subscribe, currentTheme, () => undefined);
