import { loadSettings, watchSettings, type Settings } from './storage';

/** Applies the saved theme and up/down colours to an extension page's root before it first paints, following the
system theme when the setting is System, and keeps both in step with later changes. */
export async function syncPageTheme(root: HTMLElement): Promise<void> {
  const media = matchMedia('(prefers-color-scheme: light)');
  let settings: Settings = await loadSettings();
  const apply = () => {
    root.dataset.theme = settings.theme === 'system' ? (media.matches ? 'light' : 'dark') : settings.theme;
    root.dataset.colors = settings.directionColors;
  };
  apply();
  media.addEventListener('change', apply);
  watchSettings((next) => {
    settings = next;
    apply();
  });
}
