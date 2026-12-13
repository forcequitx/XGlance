import { splitZeroCount } from '@xglance/shared/format';

/** A formatted price whose subscript zero count is drawn as small digits of the UI font, so no fallback font's glyph shows. */
export function PriceText({ text }: { text: string }) {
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
