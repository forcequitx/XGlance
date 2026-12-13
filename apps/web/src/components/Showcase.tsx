import { useEffect, useState } from 'preact/hooks';

import { VIEWS } from '../lib/shots';
import { Icon } from './Icon';
import { ShotImage, ThemedShot } from './Shot';

/** Each screenshot stays hidden until it loads, so the others are fetched in the background once the first is in; choosing a part then
shows its screenshot at once instead of an empty frame. */
function loadOtherShots() {
  const dark = matchMedia('(prefers-color-scheme: dark)').matches;
  for (const view of VIEWS) new Image().src = (dark && view.dark ? view.dark : view.shot).src;
}

/** The extension part by part, as real screenshots; choosing a part shows its screenshot in a frame that keeps its size, swept in from
the top once it has loaded. */
export function Showcase() {
  /** Null until a part is chosen; the first screenshot's sweep waits for the hero to come in. */
  const [picked, setPicked] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<string | null>(null);
  const shown = picked ?? 'overview';
  const view = VIEWS.find((v) => v.key === shown)!;
  const onReady = () => setLoaded(view.key);
  const firstReady = loaded !== null;
  useEffect(() => {
    if (firstReady) loadOtherShots();
  }, [firstReady]);
  const imageClass = ['view-image', loaded === view.key && 'loaded', picked === null && 'intro'].filter(Boolean).join(' ');
  /** Arrow keys, Home and End move between the parts, as in any tab list; only the shown part's button is in the Tab order. */
  const onKeyDown = (event: KeyboardEvent) => {
    const at = VIEWS.indexOf(view);
    const moves: Record<string, number> = { ArrowDown: at + 1, ArrowRight: at + 1, ArrowUp: at - 1, ArrowLeft: at - 1, Home: 0, End: VIEWS.length - 1 };
    if (!(event.key in moves)) return;
    event.preventDefault();
    const next = VIEWS[(moves[event.key]! + VIEWS.length) % VIEWS.length]!;
    setPicked(next.key);
    document.getElementById(`view-${next.key}`)?.focus();
  };
  return (
    <div class="showcase">
      <div class="view-list" role="tablist" aria-label="What XGlance shows" onKeyDown={onKeyDown}>
        {VIEWS.map((v) => (
          <button
            key={v.key}
            type="button"
            role="tab"
            id={`view-${v.key}`}
            tabIndex={v.key === shown ? 0 : -1}
            aria-selected={v.key === shown}
            aria-controls="view-panel"
            class={v.key === shown ? 'view on' : 'view'}
            onClick={() => setPicked(v.key)}
          >
            <span class="view-icon" aria-hidden="true">
              <Icon name={v.icon} size={15} />
            </span>
            <span class="view-text">
              <b>{v.title}</b>
              <span>{v.text}</span>
            </span>
          </button>
        ))}
      </div>
      <figure class="view-shot" id="view-panel" role="tabpanel" aria-labelledby={`view-${view.key}`}>
        <div class={`view-frame ${view.key}`}>
          <div key={view.key} class={imageClass}>
            {view.dark ? <ThemedShot dark={view.dark} light={view.shot} onReady={onReady} /> : <ShotImage shot={view.shot} onReady={onReady} />}
          </div>
        </div>
        <figcaption>{view.text}</figcaption>
      </figure>
    </div>
  );
}
