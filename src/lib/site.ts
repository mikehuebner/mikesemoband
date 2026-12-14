// Band details used across the site. Items marked PLACEHOLDER need real content.

const bandsintownId = '15679172';

export const site = {
  name: "Mike's Emo Band",
  tagline: 'Tribute to emo & pop punk',
  description:
    "Mike's Emo Band is a Seattle tribute band playing the emo and pop-punk songs you screamed along to in 2003.",
  city: 'Seattle, WA',
  // Where the site is live. Every absolute URL (link previews, canonical, JSON-LD) comes from
  // here, so it must match the host that people share. Until launch, set it to the preview host
  // the Worker deploys to (cloudflare.config.ts `domains`, or its workers.dev URL).
  url: 'https://mikesemoband.com',
  // PLACEHOLDER: confirm the address bookers should use.
  bookingEmail: 'booking@mikesemoband.com',
  bandsintownId,
  socials: {
    instagram: 'https://www.instagram.com/mikesemoband/',
    facebook: 'https://www.facebook.com/mikesemoband',
    youtube: 'https://www.youtube.com/@mikesemoband',
    bandsintown: `https://www.bandsintown.com/a/${bandsintownId}`,
  },
} as const;

// The home page shows a random few of these on every visit, so order doesn't matter.
export const coveredBands = [
  'Green Day',
  'Jimmy Eat World',
  'We The Kings',
  'Blink-182',
  'Fall Out Boy',
  'All Time Low',
  'The Story So Far',
  'AFI',
  'Dashboard Confessional',
  'My Chemical Romance',
  'Panic! At The Disco',
  'Sleeping With Sirens',
  'Sunny Day Real Estate',
  'Sum 41',
  'Mayday Parade',
  'Pierce the Veil',
  'Taking Back Sunday',
  'Paramore',
  'The Killers',
  'New Found Glory',
  'Yellowcard',
  'At The Drive-In',
  'Underoath',
  'Rise Against',
  'Fountains Of Wayne',
  'Good Charlotte',
  '30 Seconds To Mars',
  'Brand New',
  'Thursday',
  'Story Of The Year',
];

// The pile of polaroids at the top of the home page, top photo first. Photos go
// in public/photos/; `alt` says what's in the picture for people who can't see it.
// An entry without `src` shows a grey placeholder.
type Photo = { src?: string; alt: string; caption: string };
export const heroPhotos: Photo[] = [
  { alt: 'The band on stage', caption: 'us, being loud' },
  { alt: 'The crowd singing along', caption: 'the crowd did the singing' },
  { alt: 'Close-up of the drummer', caption: 'one more song!!' },
  { alt: 'The band after a show', caption: 'sweaty & happy' },
];

export const members = [
  { name: 'Kit Paul', role: 'Vocals' },
  { name: 'Jess Hope', role: 'Vocals' },
  { name: 'Daniel Mould', role: 'Guitar' },
  { name: 'David Glass', role: 'Guitar' },
  { name: 'Bret Neuman', role: 'Bass' },
  { name: 'Mike Huebner', role: 'Drums' },
];
