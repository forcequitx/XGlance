import { MASCOT } from '@xglance/shared/brand';

/** The mascot; the popup's styles hide it behind the intro's question pill and lean it out of the pill's end. */
export function Mascot() {
  return (
    <svg class="mascot" width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      <path d={MASCOT.rays} fill="none" stroke="var(--mascot-ray)" stroke-width="2" stroke-linecap="round" />
      <circle {...MASCOT.head} fill="var(--brand-fill)" />
      <g class="mascot-eyes">
        {MASCOT.eyes.map((eye) => (
          <ellipse key={eye.cx} {...eye} fill="#fff" />
        ))}
        <g class="mascot-pupils" fill="var(--brand-fill-ink)">
          {MASCOT.pupils.map((pupil) => (
            <circle key={pupil.cx} {...pupil} />
          ))}
        </g>
      </g>
      <ellipse {...MASCOT.hand} fill="var(--brand-fill)" stroke="var(--mascot-outline)" stroke-width="1.5" />
    </svg>
  );
}
