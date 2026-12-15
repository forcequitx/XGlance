import type { TokenCheck } from '@xglance/shared/api';
import { formatShare } from '@xglance/shared/format';

import { Icon, type IconName } from '@/components/Icon';
import { mainPool, MOSTLY_LOCKED_PCT, poolLock } from '@/lib/liquidity';
import type { Tone } from '@/lib/tone';

type Reading = [text: string, tone: Tone | 'faint' | ''];

const LOCK_HELP = 'Share of the main pool’s liquidity that is locked or burned.';

const authorityReading = (active: boolean | null): Reading => (active === true ? ['Active', 'down'] : active === false ? ['Renounced', 'up'] : ['Not reported', 'faint']);

/** The main pool's locked liquidity and the line that explains it; a launch curve's own wording replaces the usual one. */
function lockReading(check: TokenCheck): [Reading, string] {
  const pool = mainPool(check);
  const lock = pool ? poolLock(pool) : ({ kind: 'unknown' } as const);
  switch (lock.kind) {
    case 'curve':
      return [['On launch curve', 'up'], `A launchpad holds the main pool’s liquidity until the token graduates${lock.graduationPct !== null ? ` (${formatShare(lock.graduationPct)} of the way)` : ''}, so nobody can withdraw it.`];
    case 'moved':
      return [['Curve finished', ''], 'The main pool is a finished launch curve; its liquidity moved to a new pool.'];
    case 'share':
      return [[lock.pct === 0 ? 'None' : formatShare(lock.pct), lock.pct >= MOSTLY_LOCKED_PCT ? 'up' : ''], LOCK_HELP];
    case 'unknown':
      return [['Not reported', 'faint'], LOCK_HELP];
  }
}
const honeypotReading = (honeypot: boolean | null): Reading => (honeypot === true ? ['Honeypot', 'down'] : honeypot === false ? ['Passed', 'up'] : ['Not available', 'faint']);
const scoreReading = (score: number | null): Reading => (score === null ? ['Not available', 'faint'] : [`${Math.round(score)}/100`, score >= 60 ? 'up' : score >= 40 ? '' : 'down']);

/** A tile's label: its icon in a small square, then the words. */
function TileLabel({ icon, label }: { icon: IconName; label: string }) {
  return (
    <span class="lab">
      <span class="xg-tile-icon">
        <Icon name={icon} size={13} />
      </span>
      <span>{label}</span>
    </span>
  );
}

/** Tiles on a dotted panel: GeckoTerminal's score leads, its label left and its value right over what it combines and a 0 to 100
meter; then mint and freeze authority, the main pool's locked liquidity, the honeypot check and the developer's share, each with
the line that explains it. The five tiles go three over two, or two by two with the last spanning on a narrow card. */
export function SafetyPane({ check }: { check: TokenCheck }) {
  const token = check.token;
  const [lock, lockHelp] = lockReading(check);
  const [score, scoreTone] = scoreReading(token.gtScore);
  const rows: Array<[IconName, string, Reading, string]> = [
    ['coins', 'Mint authority', authorityReading(token.mintAuthority), 'Whether anyone can still create more tokens.'],
    ['snowflake', 'Freeze authority', authorityReading(token.freezeAuthority), 'Whether anyone can freeze holders’ tokens.'],
    ['lock', 'Main pool lock', lock, lockHelp],
    ['question', 'Honeypot check', honeypotReading(token.honeypot), token.honeypot === null ? 'CoinGecko answers “unknown” for Solana tokens.' : 'Whether the token can be sold after it is bought.'],
    ['wallet', 'Developer holds', token.devHoldingPct === null ? ['Unknown', 'faint'] : [formatShare(token.devHoldingPct), ''], 'Share of the supply in the creator’s wallet.'],
  ];
  return (
    <section class="xg-safety" aria-label="Safety">
      <div class="xg-tile xg-score">
        <TileLabel icon="shield" label="GeckoTerminal score" />
        <b class={scoreTone ? `t-${scoreTone}` : ''}>{score}</b>
        <p>Pools, transactions, creation, info and holders combined.</p>
        <span class="xg-meter" aria-hidden="true">
          {token.gtScore !== null && token.gtScore > 0 && <i class={`f-${scoreTone === 'up' || scoreTone === 'down' ? scoreTone : 'flat'}`} style={{ inlineSize: `${Math.min(100, token.gtScore)}%` }} />}
        </span>
      </div>
      <div class="xg-tile-set">
        {rows.map(([icon, label, [text, tone], help]) => (
          <div key={label} class="xg-tile">
            <TileLabel icon={icon} label={label} />
            <b class={tone ? `t-${tone}` : ''}>{text}</b>
            <span class="sub">{help}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
