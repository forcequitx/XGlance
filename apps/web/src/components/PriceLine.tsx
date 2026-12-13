import { SAMPLE_CHECK } from '../lib/sample-check';

const WIDTH = 320;

/** The $TWO price chart as a line over a tinted area, with its peak and the latest price marked. The line's length is 1, so styles
can draw it in with a dash offset. */
export function PriceLine({ height = 76 }: { height?: number }) {
  const points = SAMPLE_CHECK.chart.map(([x, y]) => [x * WIDTH, height - 5 - y * (height - 10)] as const);
  const line = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const [peakX, peakY] = points[SAMPLE_CHECK.chartPeak]!;
  const [endX, endY] = points[points.length - 1]!;
  return (
    <svg class="price-line" viewBox={`0 0 ${WIDTH} ${height}`} aria-hidden="true">
      <path class="price-area" d={`${line}L${WIDTH} ${height}L0 ${height}Z`} />
      <path class="price-stroke" d={line} pathLength={1} />
      <circle class="price-peak" cx={peakX} cy={peakY} r="4" />
      <circle class="price-now" cx={endX - 3} cy={endY} r="3.5" />
    </svg>
  );
}
