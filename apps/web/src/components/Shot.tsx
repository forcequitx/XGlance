import type { Shot } from '../lib/shots';

interface ShotOptions {
  /** Called once the image has loaded, or failed to. */
  onReady?: () => void;
}

/** A real screenshot at its own aspect ratio. */
export function ShotImage({ shot, onReady }: { shot: Shot } & ShotOptions) {
  return <img class="shot" src={shot.src} width={shot.width} height={shot.height} alt={shot.alt} decoding="async" onLoad={onReady} onError={onReady} />;
}

/** A screenshot taken in both themes; the page shows the one matching the visitor's. */
export function ThemedShot({ dark, light, onReady }: { dark: Shot; light: Shot } & ShotOptions) {
  return (
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset={dark.src} />
      <ShotImage shot={light} onReady={onReady} />
    </picture>
  );
}
