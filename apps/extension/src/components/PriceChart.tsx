import { useState } from 'preact/hooks';

/** A [time, price] point of the series. */
export type ChartPoint = [number, number];

interface Props {
  series: ChartPoint[];
  postedAt: number;
  peakAt: number | null;
  height: number;
  /** Called with the point the pointer or the arrow keys are on, and with null when they leave. */
  onScrub: (point: ChartPoint | null) => void;
  /** The point in words, for screen readers. */
  describe: (point: ChartPoint) => string;
}

/** Width of the SVG's coordinate space; the drawing stretches to the box. */
const VIEW_WIDTH = 300;
/** Space kept above the highest and below the lowest point. */
const PADDING = 5;

/** Price since the post on a log scale, with the post price as a baseline, in `--chart` when set. The SVG stretches to its box,
so the dots are HTML elements placed over it and stay round at any width. Moving the pointer over the chart, dragging a finger
across it, or the arrow keys pick a point, which a guide line and a dot mark and `onScrub` reports. */
export function PriceChart({ series, postedAt, peakAt, height, onScrub, describe }: Props) {
  const [active, setActive] = useState<number | null>(null);
  if (series.length < 2) return null;
  const t0 = series[0]![0];
  const t1 = series[series.length - 1]![0];
  const logs = series.map(([, p]) => Math.log(p));
  const lo = Math.min(...logs);
  const hi = Math.max(...logs);
  const x = (t: number) => ((t - t0) / (t1 - t0 || 1)) * VIEW_WIDTH;
  const y = (p: number) => PADDING + (1 - (Math.log(p) - lo) / (hi - lo || 1)) * (height - PADDING * 2);
  const left = (t: number) => `${(x(t) / VIEW_WIDTH) * 100}%`;
  const line = `M${series.map(([t, p]) => `${x(t).toFixed(1)},${y(p).toFixed(1)}`).join(' L')}`;
  const postPrice = series.find(([t]) => t >= postedAt)?.[1] ?? series[0]![1];
  const peak = peakAt !== null ? series.reduce((best, s) => (Math.abs(s[0] - peakAt) < Math.abs(best[0] - peakAt) ? s : best)) : null;
  const lastIndex = series.length - 1;
  const last = series[lastIndex]!;
  /** A series that shrank since a point was picked forgets the pick. */
  const index = active !== null && active <= lastIndex ? active : null;
  const picked = index === null ? null : series[index]!;

  const pick = (next: number | null) => {
    setActive(next);
    onScrub(next === null ? null : series[next]!);
  };
  /** The point nearest in time to where the pointer is across the box. */
  const nearest = (clientX: number, box: DOMRect) => {
    const t = t0 + Math.min(1, Math.max(0, (clientX - box.left) / box.width)) * (t1 - t0);
    let best = 0;
    series.forEach(([time], i) => {
      if (Math.abs(time - t) < Math.abs(series[best]![0] - t)) best = i;
    });
    return best;
  };
  const onPointer = (e: PointerEvent) => pick(nearest(e.clientX, (e.currentTarget as HTMLElement).getBoundingClientRect()));
  const onKeyDown = (e: KeyboardEvent) => {
    const from = index ?? lastIndex;
    const moves: Record<string, number | null> = { ArrowLeft: Math.max(0, from - 1), ArrowRight: Math.min(lastIndex, from + 1), Home: 0, End: lastIndex, Escape: null };
    if (!(e.key in moves)) return;
    e.preventDefault();
    pick(moves[e.key]!);
  };
  const dot = (point: ChartPoint, kind: string) => <span class={`chart-dot ${kind}`} style={{ left: left(point[0]), top: `${y(point[1])}px` }} />;

  return (
    <div
      class="chart-box"
      style={{ blockSize: `${height}px` }}
      tabIndex={0}
      role="slider"
      aria-label="Price since the post"
      aria-valuemin={0}
      aria-valuemax={lastIndex}
      aria-valuenow={index ?? lastIndex}
      aria-valuetext={describe(picked ?? last)}
      onPointerMove={onPointer}
      onPointerDown={onPointer}
      onPointerLeave={() => pick(null)}
      onPointerCancel={() => pick(null)}
      onKeyDown={onKeyDown}
      onBlur={() => pick(null)}
    >
      <svg class="chart" viewBox={`0 0 ${VIEW_WIDTH} ${height}`} preserveAspectRatio="none" style={{ blockSize: `${height}px` }} aria-hidden="true">
        <line class="base" x1="0" x2={VIEW_WIDTH} y1={y(postPrice)} y2={y(postPrice)} />
        <path class="area" d={`${line} L${VIEW_WIDTH},${height} L0,${height} Z`} />
        <path class="line" d={line} />
      </svg>
      {peak && peak !== last && dot(peak, 'peak')}
      {dot(last, 'now')}
      {picked && <span class="chart-guide" style={{ left: left(picked[0]) }} />}
      {picked && dot(picked, 'picked')}
    </div>
  );
}
