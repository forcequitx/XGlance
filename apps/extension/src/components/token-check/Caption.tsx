/** One figure of a caption: its label, its value, and the `t-*` tone class the value is painted in, if any. */
interface CaptionFigure {
  label: string;
  value: string;
  tone?: string;
}

/** A pane's summary above its list: each figure as "Label: value", in a row that wraps on a narrow card. The row is centred, or with
`spread`, its last figure sits at the right edge and any before it at the left, over the columns they sum up. */
export function Caption({ figures, spread = false }: { figures: CaptionFigure[]; spread?: boolean }) {
  return (
    <div class={spread ? 'xg-caption spread' : 'xg-caption'}>
      {figures.map((figure) => (
        <span key={figure.label}>
          {figure.label}: <b class={figure.tone}>{figure.value}</b>
        </span>
      ))}
    </div>
  );
}
