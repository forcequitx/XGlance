import { storage } from '#imports';
import type { TokenCheck, TokenCheckResult } from '@xglance/shared/api';

import { HISTORY_LIMIT, type Currency } from './config';
import { nowSeconds } from './time';

export interface Settings {
  checksOnPosts: boolean;
  /** Token checks open in full instead of as one line. */
  startExpanded: boolean;
  theme: 'system' | 'light' | 'dark';
  /** Up/down colours: green and red, or blue and orange for red-green colour blindness. */
  directionColors: 'green-red' | 'blue-orange';
  currency: Currency;
}

export const DEFAULT_SETTINGS: Settings = {
  checksOnPosts: true,
  startExpanded: false,
  theme: 'system',
  directionColors: 'green-red',
  currency: 'USD',
};

export interface SeenCheck {
  key: string;
  seenAt: number;
  check: TokenCheck;
}

/** Read it through loadSettings or watchSettings, which merge the saved value over DEFAULT_SETTINGS. */
export const settingsItem = storage.defineItem<Settings>('local:settings', { fallback: DEFAULT_SETTINGS });

/** Key of one token check in history and the session cache: one entry per post and token. */
export const checkKey = (item: { postId: string; mint: string }) => `check:${item.postId}:${item.mint}`;

/** Version 4 is the current shape of a saved token check. History saved in an older shape is cleared, because the card cannot
show it. */
export const historyItem = storage.defineItem<SeenCheck[]>('local:history', { fallback: [], version: 4, migrations: { 4: () => [] } });

/** Storage keys no current code reads (an install ID and a watch list); the background deletes them when the extension updates. */
export const UNUSED_KEYS = ['local:installId', 'local:watched'] as const;

/** Saved settings merged over the defaults, so a setting added in a later version gets its default. */
const withDefaults = (saved: Partial<Settings> | null): Settings => ({ ...DEFAULT_SETTINGS, ...saved });

export const loadSettings = async (): Promise<Settings> => withDefaults(await settingsItem.getValue());

/** Calls `apply` with the complete settings after each change; returns a function that stops watching. */
export const watchSettings = (apply: (settings: Settings) => void) => settingsItem.watch((saved) => apply(withDefaults(saved)));

let historyWrites = Promise.resolve();

/** Adds new checks to the dashboard history, newest first; writes run one after another so none is lost. */
export function addToHistory(results: TokenCheckResult[]): void {
  const checked = results.filter((r) => r.check);
  if (!checked.length) return;
  historyWrites = historyWrites
    .then(async () => {
      const history = await historyItem.getValue();
      const byKey = new Map(history.map((entry) => [entry.key, entry]));
      for (const result of checked) {
        const key = checkKey(result);
        byKey.set(key, { key, seenAt: byKey.get(key)?.seenAt ?? nowSeconds(), check: result.check! });
      }
      await historyItem.setValue([...byKey.values()].sort((a, b) => b.seenAt - a.seenAt).slice(0, HISTORY_LIMIT));
    })
    /** Keeps the chain going, so one failed write does not stop later ones; history only feeds the popup. */
    .catch(() => undefined);
}
