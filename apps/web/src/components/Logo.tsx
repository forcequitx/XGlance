import { BRAND, MARK } from '@xglance/shared/brand';

/** The XGlance mark; in the header, `.mark-ray` carries its glance animation. */
export function BrandMark({ size }: { size: number }) {
  return (
    <svg class="mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <g>
        <path d={MARK.lid} fill="none" stroke="var(--mark-main)" stroke-width="7" stroke-linecap="round" />
        <circle {...MARK.pupil} fill="var(--mark-main)" />
      </g>
      <g fill="none" stroke="var(--mark-glance)" stroke-width="5.5" stroke-linecap="round">
        {MARK.rays.map((d) => (
          <path key={d} class="mark-ray" d={d} />
        ))}
      </g>
    </svg>
  );
}

/** The brand name as the logo writes it: Outfit, with its first letter in the accent. */
export function Wordmark() {
  return (
    <span class="wordmark">
      <b>{BRAND.slice(0, 1)}</b>
      {BRAND.slice(1)}
    </span>
  );
}
