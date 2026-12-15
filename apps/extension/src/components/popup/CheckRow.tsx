import type { TokenCheck } from '@xglance/shared/api';
import { formatElapsed, percentChange } from '@xglance/shared/format';
import { xPostUrl } from '@xglance/shared/x-post';

import { Delta } from '@/components/Delta';
import { TokenMark } from '@/components/TokenMark';
import { VerdictChip } from '@/components/Verdict';

/** One kept token check as a row that links to its post. */
export function CheckRow({ check }: { check: TokenCheck }) {
  return (
    <a class="check-row" href={xPostUrl(check.handle, check.postId)} target="_blank" rel="noopener noreferrer">
      <TokenMark check={check} size={26} />
      <span class="check-row-main">
        <span class="check-row-title">
          <span class="symbol" title={`$${check.token.symbol}`}>${check.token.symbol}</span>
          <VerdictChip check={check} />
        </span>
        <span class="check-row-sub">
          @{check.handle} · {formatElapsed(check.postedAt)} ago
        </span>
      </span>
      <Delta pct={percentChange(check.price.atPost, check.price.now)} />
    </a>
  );
}
