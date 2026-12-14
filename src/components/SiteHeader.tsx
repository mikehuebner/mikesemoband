import { Link, rootRouteId, useLoaderData } from '@tanstack/react-router';
import { cn } from 'cn';
import { MenuIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import type { CSSProperties } from 'react';

import { Logo } from '@/components/Logo';
import { Doodle } from '@/components/Scrapbook';
import { SocialLinks } from '@/components/SocialLinks';
import { ThemeToggle } from '@/components/ThemeToggle';
import { buttonVariants } from '@/components/ui/button';
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { site } from '@/lib/site';

// `note` is the scribble under each link in the phone menu; `prop` and `pen`
// are the desktop hover gag and squiggle colour (see styles.css). Most links jump to a part
// of the home page; Vote goes to the show-night vote, tagged so backstage sees a phone's
// first visit came from the menu. Vote only shows while a show's voting is open.
const nav = [
  {
    label: 'Shows',
    to: '/',
    hash: 'shows',
    note: 'come sing along',
    prop: 'stars',
    pen: 'text-marker-red',
  },
  {
    label: 'Music',
    to: '/',
    hash: 'songs',
    note: 'the bands we cover',
    prop: 'notes',
    pen: 'text-pen-purple',
  },
  {
    label: 'Band',
    to: '/',
    hash: 'band',
    note: "who's who",
    prop: 'amp',
    pen: 'text-marker-orange',
  },
  {
    label: 'Vote',
    to: '/vote',
    search: { from: 'nav' },
    note: 'pick a song we play',
    prop: 'circle',
    pen: 'text-pen-blue',
  },
] as const;

const vars = (v: Record<string, string>) => v as CSSProperties;

// Where each burst star flies to, its delay and its colour.
const stars = [
  ['-38px', '-15px', '0ms', 'text-pen-purple'],
  ['34px', '-16px', '80ms', 'text-marker-red'],
  ['-30px', '18px', '160ms', 'text-pen-blue'],
  ['40px', '16px', '60ms', 'text-marker-orange'],
];

const notes = [
  ['♪', '15%', '0ms', '-6px', 'text-pen-purple'],
  ['♫', '50%', '450ms', '6px', 'text-pen-blue'],
  ['♪', '80%', '900ms', '-4px', 'text-marker-red'],
];

function NavProp({ prop, pen }: Pick<(typeof nav)[number], 'prop' | 'pen'>) {
  if (prop === 'stars')
    return stars.map(([x, y, delay, color]) => (
      <span key={x} className={cn('nav-star', color)} style={vars({ '--x': x, '--y': y, '--delay': delay })}>
        <Doodle kind="star" className="size-full fill-current" />
      </span>
    ));
  // Circled in pen and ticked, like marking your pick on a ballot.
  if (prop === 'circle')
    return (
      <>
        <svg className={cn('nav-circle', pen)} viewBox="0 0 100 50" preserveAspectRatio="none">
          <path d="M62 5 C88 4 98 15 96 26 C94 40 64 46 42 45 C17 44 3 35 4 23 C5 11 28 3 70 8" pathLength={1} />
        </svg>
        <svg className="nav-check text-marker-red" viewBox="0 0 24 24">
          <path d="M4 13 L9.5 18.5 L21 4" pathLength={1} />
        </svg>
      </>
    );
  if (prop === 'notes')
    return notes.map(([note, left, delay, x, color]) => (
      <span key={delay} className={cn('nav-note', color)} style={vars({ left, '--delay': delay, '--x': x })}>
        {note}
      </span>
    ));
  return (
    <>
      <span className="nav-wave left-0" style={vars({ '--x': '-6px' })}>
        ((
      </span>
      <span className="nav-wave right-0" style={vars({ '--x': '6px' })}>
        ))
      </span>
    </>
  );
}

// Four wavelengths repeated twice, so sliding it left by half loops cleanly.
const squiggle = `M0 4 q5 -3.5 10 0${' t10 0'.repeat(15)}`;

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const vote = useLoaderData({ from: rootRouteId });
  const items = nav.filter((item) => item.label !== 'Vote' || vote);

  return (
    <header className="sticky top-0 z-40 border-b-2 border-ink bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
        <Link to="/" className="font-display text-xl">
          {site.name}
        </Link>

        <nav className="ml-auto hidden items-center gap-1 md:flex">
          {items.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              hash={'hash' in item ? item.hash : undefined}
              search={'search' in item ? item.search : undefined}
              data-prop={item.prop}
              className="nav-link relative rounded-md px-3 py-2 font-display text-lg tracking-wide outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span aria-hidden>
                <NavProp prop={item.prop} pen={item.pen} />
              </span>
              <span className="nav-label">{item.label}</span>
              <span aria-hidden className={cn('nav-squiggle', item.pen)}>
                <svg viewBox="0 0 160 8" preserveAspectRatio="none">
                  <path
                    d={squiggle}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
              </span>
            </Link>
          ))}
          <Link to="/book" className={cn(buttonVariants(), 'ml-2')}>
            Book us
          </Link>
        </nav>

        <ThemeToggle className="-mr-2 ml-auto md:mr-0 md:ml-0" />

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger
            className={cn(buttonVariants({ variant: 'outline', size: 'icon' }), 'md:hidden')}
            aria-label="Open menu"
          >
            <MenuIcon />
          </SheetTrigger>
          {/* A notebook page: numbers sit in the margin, links on the lines. */}
          <SheetContent
            side="right"
            showCloseButton={false}
            className="gap-0 overflow-y-auto border-l-2 border-ink paper bg-background p-0"
          >
            <div className="flex items-start justify-between gap-3 pt-5 pr-4 pl-14">
              <SheetTitle className="w-36 -rotate-3">
                <Logo className="w-full" />
              </SheetTitle>
              <SheetClose
                className={cn(buttonVariants({ variant: 'outline', size: 'icon' }), 'rotate-3')}
                aria-label="Close menu"
              >
                <XIcon />
              </SheetClose>
            </div>

            <nav className="mt-6">
              <ol>
                {items.map((item, i) => (
                  <li key={item.label}>
                    <Link
                      to={item.to}
                      hash={'hash' in item ? item.hash : undefined}
                      search={'search' in item ? item.search : undefined}
                      onClick={() => setOpen(false)}
                      className="group grid grid-cols-[2.75rem_1fr] items-baseline py-2 outline-none"
                    >
                      <span className="text-center font-display text-lg text-pen-purple">{i + 1}.</span>
                      <span className="pl-3">
                        <span className="font-display text-4xl leading-tight group-hover:highlight group-focus-visible:highlight">
                          {item.label}
                        </span>
                        <span className="block font-display text-sm text-pen-blue">{item.note}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </nav>

            <div className="relative mt-6 pr-5 pl-14">
              <Link
                to="/book"
                onClick={() => setOpen(false)}
                className={cn(buttonVariants({ size: 'lg' }), 'h-12 w-full -rotate-2 text-xl')}
              >
                Book us!!
              </Link>
              <Doodle kind="star" className="absolute -bottom-12 left-16 size-8 rotate-12 text-pen-purple" />
            </div>

            <div className="mt-auto pt-16 pr-5 pb-6 pl-14">
              <p className="font-display text-lg text-pen-purple">follow along ♥</p>
              <SocialLinks className="-ml-2" />
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
