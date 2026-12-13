import { cn } from 'cn';
import { siBandsintown, siFacebook, siInstagram, siYoutube } from 'simple-icons';

import { site } from '@/lib/site';

const links = [
  { label: 'Instagram', href: site.socials.instagram, icon: siInstagram },
  { label: 'Facebook', href: site.socials.facebook, icon: siFacebook },
  { label: 'YouTube', href: site.socials.youtube, icon: siYoutube },
  { label: 'Bandsintown', href: site.socials.bandsintown, icon: siBandsintown },
];

export function SocialLinks({ className }: { className?: string }) {
  return (
    <ul className={cn('flex items-center gap-1', className)}>
      {links.map(({ label, href, icon }) => (
        <li key={label}>
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            aria-label={label}
            className="flex size-9 items-center justify-center rounded-md hover:bg-current/15"
          >
            <svg viewBox="0 0 24 24" className="size-5 fill-current" aria-hidden>
              <path d={icon.path} />
            </svg>
          </a>
        </li>
      ))}
    </ul>
  );
}
