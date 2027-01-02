// Band details used across the site. Items marked PLACEHOLDER need real content.

const bandsintownId = '15679172';

export const site = {
  name: "Mike's Emo Band",
  tagline: 'Tribute to emo & pop punk',
  // Doubles as the home page's search snippet: under ~160 characters, with the bands people
  // search for by name.
  description:
    'A Seattle emo and pop-punk tribute band, playing the My Chemical Romance, Fall Out Boy, Paramore and Blink-182 songs you screamed along to in 2003.',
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
  // Where the band changes its shows, signed in to Bandsintown. It has no known address for one show.
  bandsintownEdit: 'https://artists.bandsintown.com/artist/events/upcoming',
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
