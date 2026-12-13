import { useEffect, useRef } from 'preact/hooks';

import { reducedMotion } from '../lib/motion';

const PRINT_MS = 1800;
const DOT_RADIUS = 1.3;

/** A grid of dots behind the hero, drawn in its `color`. When the page opens the dots print in from the centre outwards; after that
the field is redrawn only when its size or the colour scheme changes. */
export function DotField() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current!;
    const context = element.getContext('2d');
    if (!context) return;
    let printed = reducedMotion() ? 1 : 0;

    const draw = () => {
      const ratio = Math.min(devicePixelRatio || 1, 2);
      const width = element.clientWidth;
      const height = element.clientHeight;
      if (element.width !== Math.round(width * ratio) || element.height !== Math.round(height * ratio)) {
        element.width = Math.round(width * ratio);
        element.height = Math.round(height * ratio);
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      const gap = width < 700 ? 16 : 20;
      const centreX = width / 2;
      const centreY = height * 0.55;
      const reach = Math.hypot(Math.max(centreX, width - centreX), Math.max(centreY, height - centreY));
      const dots = new Path2D();
      for (let y = gap / 2; y < height; y += gap) {
        for (let x = gap / 2; x < width; x += gap) {
          /** Dots near the centre are fully grown first; the far corners last. */
          const grown = Math.min(1, Math.max(0, printed * 1.6 - (Math.hypot(x - centreX, y - centreY) / reach) * 0.6));
          if (grown === 0) continue;
          const radius = DOT_RADIUS * grown;
          dots.moveTo(x + radius, y);
          dots.arc(x, y, radius, 0, Math.PI * 2);
        }
      }
      context.fillStyle = getComputedStyle(element).color;
      context.fill(dots);
    };

    /** While the dots print in, every frame draws; after that, one redraw at the next frame covers any number of changes. */
    let printFrame = 0;
    let redrawFrame = 0;
    const redraw = () => {
      if (printed < 1) return;
      cancelAnimationFrame(redrawFrame);
      redrawFrame = requestAnimationFrame(draw);
    };
    if (printed < 1) {
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / PRINT_MS);
        printed = 1 - (1 - t) ** 3;
        draw();
        if (t < 1) printFrame = requestAnimationFrame(step);
      };
      printFrame = requestAnimationFrame(step);
    } else {
      draw();
    }
    const resize = new ResizeObserver(redraw);
    resize.observe(element);
    const scheme = matchMedia('(prefers-color-scheme: dark)');
    scheme.addEventListener('change', redraw);
    return () => {
      cancelAnimationFrame(printFrame);
      cancelAnimationFrame(redrawFrame);
      resize.disconnect();
      scheme.removeEventListener('change', redraw);
    };
  }, []);
  return <canvas ref={canvas} class="dot-field" aria-hidden="true" />;
}
