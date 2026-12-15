import { useEffect, useRef } from 'preact/hooks';

import { gsap, reducedMotion } from '../lib/motion';
import type { Shot } from '../lib/shots';

const CELL_PX = 9;

/** A screenshot that prints in as it scrolls into view: first as dots in the colours of the image beneath them, growing from the
centre, then the image itself fading in over them. The theme's own screenshot is drawn, and redrawn when the theme changes. */
export function DotImage({ light, dark }: { light: Shot; dark: Shot }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current!;
    const context = element.getContext('2d');
    if (!context) return;
    const scheme = matchMedia('(prefers-color-scheme: dark)');
    let image: HTMLImageElement | null = null;
    /** The image's average colour in each cell, from a copy shrunk to one pixel per cell. */
    let cells: { columns: number; rows: number; data: Uint8ClampedArray } | null = null;
    let progress = reducedMotion() ? 1 : 0;

    const draw = () => {
      if (!image || !cells) return;
      const ratio = Math.min(devicePixelRatio || 1, 2);
      const width = element.clientWidth;
      const height = element.clientHeight;
      /** The canvas keeps the screenshot's aspect ratio, so its height changes only with its width. */
      if (element.width !== Math.round(width * ratio)) {
        element.width = Math.round(width * ratio);
        element.height = Math.round(height * ratio);
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      const sharp = Math.min(1, Math.max(0, (progress - 0.55) / 0.4));
      if (sharp < 1) {
        const { columns, rows, data } = cells;
        const cellWidth = width / columns;
        const cellHeight = height / rows;
        for (let row = 0; row < rows; row++) {
          for (let column = 0; column < columns; column++) {
            const distance = Math.hypot(column / columns - 0.5, row / rows - 0.5);
            const grown = Math.min(1, Math.max(0, progress * 1.8 - distance * 0.9));
            if (grown === 0) continue;
            const at = (row * columns + column) * 4;
            context.fillStyle = `rgb(${data[at]} ${data[at + 1]} ${data[at + 2]})`;
            context.beginPath();
            context.arc((column + 0.5) * cellWidth, (row + 0.5) * cellHeight, (Math.min(cellWidth, cellHeight) / 2) * grown, 0, Math.PI * 2);
            context.fill();
          }
        }
      }
      if (sharp > 0) {
        context.globalAlpha = sharp;
        context.drawImage(image, 0, 0, width, height);
        context.globalAlpha = 1;
      }
    };

    const columnCount = () => Math.max(1, Math.round(element.clientWidth / CELL_PX));

    const sample = (source: HTMLImageElement, shot: Shot) => {
      const columns = columnCount();
      const rows = Math.max(1, Math.round((columns * shot.height) / shot.width));
      const shrunk = document.createElement('canvas');
      shrunk.width = columns;
      shrunk.height = rows;
      const shrunkContext = shrunk.getContext('2d')!;
      shrunkContext.drawImage(source, 0, 0, columns, rows);
      cells = { columns, rows, data: shrunkContext.getImageData(0, 0, columns, rows).data };
      image = source;
      draw();
    };

    /** The screenshot `image` holds, and a count of loads: an image that arrives is drawn only if no newer load has started. */
    let imageShot: Shot | null = null;
    let loadId = 0;
    /** Loads the theme's screenshot when it is not the one drawn; otherwise samples it again only when the number of cells changed. */
    const load = () => {
      const shot = scheme.matches ? dark : light;
      if (image && imageShot === shot) {
        if (cells?.columns === columnCount()) draw();
        else sample(image, shot);
        return;
      }
      const id = ++loadId;
      const next = new Image();
      next.onload = () => {
        if (id !== loadId) return;
        imageShot = shot;
        sample(next, shot);
      };
      next.src = shot.src;
    };
    scheme.addEventListener('change', load);
    /** Also loads the image the first time, as an observer reports the size it starts with. */
    const resize = new ResizeObserver(load);
    resize.observe(element);

    const scrolled = { progress };
    const tween = reducedMotion()
      ? null
      : gsap.to(scrolled, {
          progress: 1,
          ease: 'none',
          onUpdate: () => {
            progress = scrolled.progress;
            draw();
          },
          scrollTrigger: { trigger: element, start: 'top 90%', end: 'center 55%', scrub: 0.5 },
        });
    return () => {
      scheme.removeEventListener('change', load);
      resize.disconnect();
      tween?.scrollTrigger?.kill();
      tween?.kill();
    };
  }, []);
  return <canvas ref={canvas} class="dot-image" role="img" aria-label={light.alt} style={{ aspectRatio: `${light.width} / ${light.height}` }} />;
}
