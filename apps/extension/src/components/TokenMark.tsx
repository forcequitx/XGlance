import type { TokenCheck } from '@xglance/shared/api';
import { useState } from 'preact/hooks';

import { isLogoUrl, tokenLogo } from '@/lib/token-logo';

/** Only a logo already inlined as a data URL, or one on CoinGecko's own image hosts, is loaded. */
const isSafeLogo = (image: string) => image.startsWith('data:image/') || isLogoUrl(image);

/** The token's logo, or its first letter when there is none or it fails to load. */
export function TokenMark({ check, size }: { check: TokenCheck; size: number }) {
  const image = tokenLogo(check);
  const symbol = check.token.symbol || '?';
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <span class="token-mark" style={{ inlineSize: `${size}px`, blockSize: `${size}px`, fontSize: `${Math.round(size * 0.42)}px` }} aria-hidden="true">
      {image && isSafeLogo(image) && failed !== image ? <img src={image} alt="" loading="lazy" referrerpolicy="no-referrer" onError={() => setFailed(image)} /> : symbol.slice(0, 1).toUpperCase()}
    </span>
  );
}
