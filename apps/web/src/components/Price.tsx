import { formatPrice, splitZeroCount } from '@xglance/shared/format';

/** A USD price; the count of a tiny price's run of zeros is drawn as small digits of the page font. */
export function Price({ usd }: { usd: number | null }) {
  const text = formatPrice(usd);
  const parts = splitZeroCount(text);
  if (!parts) return <>{text}</>;
  return (
    <>
      {parts.head}
      <span class="zero-count">{parts.zeros}</span>
      {parts.tail}
    </>
  );
}
