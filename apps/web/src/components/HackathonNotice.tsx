import { useLayoutEffect, useRef, useState } from 'preact/hooks';

import { Icon } from './Icon';

/** Remembers in this browser that the visitor closed the notice, so it stays closed on later visits. */
const CLOSED_KEY = 'xglance:hackathon-notice';

function wasClosed(): boolean {
  try {
    return localStorage.getItem(CLOSED_KEY) === 'closed';
  } catch {
    /** Storage can be blocked, as in some private windows; the notice then shows, and closing it lasts for this visit. */
    return false;
  }
}

/** The line above the navigation bar naming the hackathon XGlance is an entry for, with a button that closes it. While it shows,
the page's root carries `data-notice="open"`, which gives the header its extra height. */
export function HackathonNotice() {
  const [open, setOpen] = useState(() => !wasClosed());
  const mounted = useRef(false);

  useLayoutEffect(() => {
    document.documentElement.dataset.notice = open ? 'open' : 'closed';
    /** The pinned hero keeps the padding it measured, so closing the notice asks the scroll animations to measure again. Loaded
    only then, so the proofs page, which has none, does not carry them. */
    if (mounted.current) void import('../lib/motion').then(({ ScrollTrigger }) => ScrollTrigger.refresh());
    mounted.current = true;
  }, [open]);

  if (!open) return null;
  const close = () => {
    setOpen(false);
    /** The focused close button goes with the notice, so focus moves to the brand link that starts the header. */
    document.querySelector<HTMLElement>('.site-header .brand')?.focus();
    try {
      localStorage.setItem(CLOSED_KEY, 'closed');
    } catch {
      /** Blocked storage: the notice stays closed until the page is opened again. */
    }
  };
  return (
    <div class="header-notice">
      <span class="notice-ribbon">
        <Icon name="medal" size={13} />
        Entry
      </span>
      <p>
        <span class="notice-long">
          Consumer track of <b>Long Tail: Consumer Apps with CoinGecko Data</b>, by CoinGecko API and Superteam
        </span>
        <span class="notice-short">
          Consumer track · <b>Long Tail</b>
        </span>
      </p>
      <button type="button" class="notice-close" onClick={close} aria-label="Close this notice" title="Close">
        <Icon name="close" size={12} />
      </button>
    </div>
  );
}
