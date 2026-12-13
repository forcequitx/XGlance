import { COINGECKO_URL, HOME_PAGE, PROOFS_PAGE } from '../lib/config';
import { Icon } from './Icon';
import { BrandMark, Wordmark } from './Logo';

const COLUMNS = [
  {
    title: 'Product',
    links: [
      { href: `${HOME_PAGE}#features`, label: 'What it shows' },
      { href: `${HOME_PAGE}#checks`, label: 'The checks' },
      { href: `${HOME_PAGE}#download`, label: 'Download' },
    ],
  },
  {
    title: 'Proof of call',
    links: [
      { href: PROOFS_PAGE, label: 'Saved calls' },
      { href: `${PROOFS_PAGE}#verify`, label: 'Verify one yourself' },
    ],
  },
];

/** CoinGecko's attribution guide asks for its logo, linked to coingecko.com, beside "Data powered by"; the referral tag is the one
the guide suggests. */
const COINGECKO_LINK = `${COINGECKO_URL}/?utm_source=xglance&utm_medium=referral`;

export function Footer() {
  return (
    <footer class="site-footer">
      <div class="wrap footer-top">
        <div class="footer-brand">
          <a class="brand" href={HOME_PAGE} aria-label="XGlance home">
            <BrandMark size={22} />
            <Wordmark />
          </a>
          <p>A token check under every post on X that names a Solana token.</p>
        </div>
        {COLUMNS.map((column) => (
          <nav key={column.title} class="footer-column" aria-label={column.title}>
            <p>{column.title}</p>
            {column.links.map((link) => (
              <a key={link.href} href={link.href}>
                {link.label}
              </a>
            ))}
          </nav>
        ))}
      </div>
      <div class="wrap footer-row footer-bottom">
        <a class="powered" href={COINGECKO_LINK} target="_blank" rel="noopener">
          Data powered by{' '}
          <img src="/coingecko-symbol.svg" width="18" height="18" alt="" />
          <b>CoinGecko</b>
          <Icon name="arrowUpRight" size={13} />
        </a>
        <a class="footer-top-link" href="#top">
          Back to top
          <Icon name="up" size={13} />
        </a>
      </div>
      <div class="wrap footer-giant-box">
        <p class="footer-giant" aria-hidden="true">
          XGlance
        </p>
      </div>
    </footer>
  );
}
