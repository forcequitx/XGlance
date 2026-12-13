import { useEffect, useState } from 'preact/hooks';

import { HOME_PAGE, PROOFS_PAGE } from '../lib/config';
import { HackathonNotice } from './HackathonNotice';
import { BrandMark, Wordmark } from './Logo';

/** Links from the landing page; the proofs page opens in a new tab. */
const HOME_LINKS = [
  { href: '#features', label: 'What it shows' },
  { href: '#download', label: 'Download' },
  { href: PROOFS_PAGE, label: 'Proof of call', primary: true, newTab: true },
];
/** Links from the proofs page back to the landing page and within it. */
const PROOFS_LINKS = [
  { href: `${HOME_PAGE}#features`, label: 'What it shows' },
  { href: `${HOME_PAGE}#download`, label: 'Download' },
  { href: '#verify', label: 'Verify', primary: true },
];

/** Above this scroll depth the bar never hides, so it stays while the top of the page is read. */
const HIDE_AFTER_PX = 600;

/** The bar is clear at the top of the page and solid once the page scrolls; it slides away while scrolling down and comes back on
the way up. The link to the section in the middle of the screen is marked as the current one. */
export function Header({ page }: { page: 'home' | 'proofs' }) {
  const links = page === 'home' ? HOME_LINKS : PROOFS_LINKS;
  const [solid, setSolid] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    let last = scrollY;
    const onScroll = () => {
      const y = scrollY;
      setSolid(y > 8);
      if (y > HIDE_AFTER_PX && y > last + 4) setHidden(true);
      else if (y < last - 4 || y <= HIDE_AFTER_PX) setHidden(false);
      last = y;
    };
    onScroll();
    addEventListener('scroll', onScroll, { passive: true });
    const sections = links.flatMap((link) => (link.href.startsWith('#') ? [document.getElementById(link.href.slice(1))] : [])).filter((s) => s !== null);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const href = `#${entry.target.id}`;
          setCurrent((shown) => (entry.isIntersecting ? href : shown === href ? null : shown));
        }
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    sections.forEach((section) => observer.observe(section));
    return () => {
      removeEventListener('scroll', onScroll);
      observer.disconnect();
    };
  }, [links]);

  return (
    <header class={['site-header', solid && 'is-solid', hidden && 'is-hidden'].filter(Boolean).join(' ')}>
      <HackathonNotice />
      <div class="wrap header-row">
        <a class="brand" href={page === 'home' ? '#top' : HOME_PAGE} aria-label={page === 'home' ? 'XGlance, back to the top' : 'XGlance home'}>
          <BrandMark size={28} />
          <Wordmark />
        </a>
        <nav class="header-nav" aria-label="Site">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              class={'primary' in link ? 'nav-primary' : undefined}
              aria-current={current === link.href ? 'location' : undefined}
              {...('newTab' in link ? { target: '_blank', rel: 'noopener' } : {})}
            >
              {link.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}
