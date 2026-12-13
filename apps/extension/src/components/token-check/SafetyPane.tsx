import type { TokenCheck } from '@xglance/shared/api';
import { formatShare } from '@xglance/shared/format';

import { Icon, type IconName } from '@/components/Icon';
import { mainPool, MOSTLY_LOCKED_PCT, poolLock } from '@/lib/liquidity';
import type { Tone } from '@/lib/tone';

type Reading = [text: string, tone: Tone | 'faint' | ''];

const LOCK_HELP = 'Share of the main pool’s liquidity that is locked or burned, as CoinGecko reports it each day. The Pools tab shows every pool’s.';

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

/** Mint and freeze authority, the main pool's locked liquidity, the honeypot check, the developer's share and GeckoTerminal's
score. */
export function SafetyPane({ check }: { check: TokenCheck }) {
  const token = check.token;
  const [lock, lockHelp] = lockReading(check);
  const rows: Array<[IconName, string, Reading, string]> = [
    ['coins', 'Mint authority', authorityReading(token.mintAuthority), 'Whether anyone can still create more tokens.'],
    ['snowflake', 'Freeze authority', authorityReading(token.freezeAuthority), 'Whether anyone can freeze holders’ tokens.'],
    ['lock', 'Main pool lock', lock, lockHelp],
    ['question', 'Honeypot check', honeypotReading(token.honeypot), 'CoinGecko answers “unknown” for Solana tokens today.'],
    ['wallet', 'Developer holds', token.devHoldingPct === null ? ['Unknown', 'faint'] : [formatShare(token.devHoldingPct), ''], 'Share of the supply in the creator’s wallet.'],
    ['shield', 'GeckoTerminal score', scoreReading(token.gtScore), 'Pools, transactions, creation, info and holders combined.'],
  ];
  return (
    <div class="xg-box xg-safety">
      {rows.map(([icon, label, [text, tone], help]) => (
        <div key={label} class="xg-safety-row" title={help}>
          <span>
            <Icon name={icon} size={14} />
            {label}
            <span class="xg-sr-only">. {help}</span>
          </span>
          <b class={tone ? `t-${tone}` : ''}>{text}</b>
        </div>
      ))}
    </div>
  );
}
