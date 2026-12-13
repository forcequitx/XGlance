import { BRAND, MARK } from '@xglance/shared/brand';

/** The XGlance mark: an open eyelid with three glance lines above it, in the mark's two tones. With `live`, a page that
styles `.mark.live` animates the eye and each glance line. */
export function BrandMark({ size, live = false }: { size: number; live?: boolean }) {
  return (
    <svg class={live ? 'mark live' : 'mark'} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <g class="mark-eye">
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

/** The brand mark on its tile. */
export function Logo({ small = false }: { small?: boolean }) {
  return (
    <span class={`logo ${small ? 'sm' : ''}`} aria-hidden="true">
      <BrandMark size={small ? 16 : 22} />
    </span>
  );
}

/** The brand name as the logo writes it: Outfit, with its first letter in the mark's colour. */
export function Wordmark() {
  return (
    <span class="wordmark">
      <b>{BRAND.slice(0, 1)}</b>
      {BRAND.slice(1)}
    </span>
  );
}
