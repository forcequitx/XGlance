import { ICON_PATHS, type IconName } from '@xglance/shared/icons';

/** An icon from the site's set inside an SVG drawing, `size` units square with its top left corner at `x`, `y`. */
function ArtIcon({ name, x, y, size }: { name: IconName; x: number; y: number; size: number }) {
  return (
    <svg x={x} y={y} width={size} height={size} viewBox="0 0 256 256">
      <path d={ICON_PATHS[name]} fill="currentColor" />
    </svg>
  );
}

/** A coin with a ticker on its face. */
function Coin({ x, y, r, kind }: { x: number; y: number; r: number; kind: 'real' | 'copy' }) {
  return (
    <g class={`art-coin ${kind}`} transform={`translate(${x} ${y})`}>
      <circle r={r} />
      <circle class="art-coin-ring" r={r - 8} />
      <text y="7" text-anchor="middle">
        $TWO
      </text>
    </g>
  );
}

/** A label tag above a coin. */
function Tag({ x, y, text, kind }: { x: number; y: number; text: string; kind: 'real' | 'copy' }) {
  const width = text.length * 8 + 22;
  return (
    <g class={`art-tag ${kind}`} transform={`translate(${x - width / 2} ${y})`}>
      <rect width={width} height="24" rx="6" />
      <text x={width / 2} y="16.5" text-anchor="middle">
        {text}
      </text>
    </g>
  );
}

/** Three coins under one ticker: the real one in front, two copies behind it that slide out to either side. */
export function CopiesArt() {
  return (
    <svg class="risk-art" viewBox="0 0 360 260" aria-hidden="true">
      <g class="art-copy-left">
        <Coin x={76} y={168} r={46} kind="copy" />
        <Tag x={76} y={100} text="Copy" kind="copy" />
      </g>
      <g class="art-copy-right">
        <Coin x={284} y={168} r={46} kind="copy" />
        <Tag x={284} y={100} text="Lookalike" kind="copy" />
      </g>
      <g>
        <Coin x={180} y={172} r={60} kind="real" />
        <Tag x={180} y={78} text="Verified" kind="real" />
      </g>
    </svg>
  );
}

/** A pool drawn as a tank: a dashed line high up where the pools claim their liquidity is, and the real SOL, USDC and USDT as a
thin layer at the bottom, with the gap between them marked. */
export function LiquidityArt() {
  return (
    <svg class="risk-art" viewBox="0 0 360 260" aria-hidden="true">
      <rect class="art-tank" x="112" y="36" width="136" height="196" rx="14" />
      <rect class="art-water" x="113" y="196" width="134" height="35" rx="0" />
      <line class="art-claimed" x1="100" y1="62" x2="260" y2="62" />
      <text class="art-label warn" x="268" y="67">
        Claimed
      </text>
      <text class="art-label gain" x="268" y="219">
        Real
      </text>
      <g class="art-gap">
        <line x1="180" y1="74" x2="180" y2="184" />
        <path d="M172 82l8-9 8 9M172 176l8 9 8-9" />
      </g>
      <text class="art-label muted" x="92" y="134" text-anchor="end">
        Not there
      </text>
    </svg>
  );
}

const SQUARE = 14;
/** The squares that make up the right of the post, 6 across and 9 down, which drift away as it is deleted: [column, row]. */
const DISSOLVE = Array.from({ length: 6 * 9 }, (_, i) => [i % 6, Math.floor(i / 6)] as const);

/** A post on X with a ticker in it, the right of it made of squares that drift away, and a deleted tag. */
export function DeletedArt() {
  return (
    <svg class="risk-art" viewBox="0 0 360 260" aria-hidden="true">
      <path class="art-post" d="M68 58H220V184H68a12 12 0 0 1-12-12V70a12 12 0 0 1 12-12Z" />
      <circle class="art-avatar" cx="84" cy="86" r="14" />
      <rect class="art-line strong" x="106" y="78" width="70" height="8" rx="4" />
      <rect class="art-line" x="106" y="92" width="46" height="6" rx="3" />
      <rect class="art-line" x="72" y="116" width="140" height="7" rx="3.5" />
      <rect class="art-line" x="72" y="130" width="110" height="7" rx="3.5" />
      <g class="art-cashtag">
        <rect x="72" y="148" width="64" height="22" rx="6" />
        <text x="104" y="163.5" text-anchor="middle">
          $TOKEN
        </text>
      </g>
      <g class="art-dissolve">
        {DISSOLVE.map(([column, row]) => (
          <rect key={`${column}-${row}`} x={220 + column * SQUARE} y={58 + row * SQUARE} width={SQUARE + 0.5} height={SQUARE + 0.5} />
        ))}
      </g>
      <g class="art-tag copy art-deleted" transform="translate(196 196)">
        <rect width="120" height="28" rx="7" />
        <ArtIcon name="trash" x={12} y={6} size={16} />
        <text x="34" y="19">
          Post deleted
        </text>
      </g>
    </svg>
  );
}
