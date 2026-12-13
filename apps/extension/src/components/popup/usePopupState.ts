import { USD, type Money } from '@xglance/shared/format';
import { useEffect, useState } from 'preact/hooks';

import { loadMoney } from '@/lib/money';
import { DEFAULT_SETTINGS, historyItem, loadSettings, watchSettings, type SeenCheck, type Settings } from '@/lib/storage';

interface PopupState {
  /** False until settings and history have been read from storage. */
  ready: boolean;
  settings: Settings;
  history: SeenCheck[];
  money: Money;
}

/** Live popup state: settings and token check history from storage, exchange rates via the background. */
export function usePopupState(): PopupState {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [history, setHistory] = useState<SeenCheck[]>([]);
  const [money, setMoney] = useState<Money>(USD);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void Promise.all([loadSettings(), historyItem.getValue()]).then(([savedSettings, savedHistory]) => {
      setSettings(savedSettings);
      setHistory(savedHistory);
      setReady(true);
    });
    const unwatch = [watchSettings(setSettings), historyItem.watch((saved) => setHistory(saved ?? []))];
    return () => unwatch.forEach((stop) => stop());
  }, []);

  /** A rate that arrives after the currency changed again is ignored. */
  useEffect(() => {
    let live = true;
    void loadMoney(settings.currency).then((next) => {
      if (live) setMoney(next);
    });
    return () => {
      live = false;
    };
  }, [settings.currency]);

  return { ready, settings, history, money };
}
