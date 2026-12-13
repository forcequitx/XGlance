import { useEffect, useRef, useState } from 'preact/hooks';

import { Icon } from '@/components/Icon';
import { BrandMark, Wordmark } from '@/components/Logo';
import { Tabs, type TabItem } from '@/components/Tabs';
import { todayStats } from '@/lib/today-stats';

import { ChecksTab } from './ChecksTab';
import { Intro } from './Intro';
import { SettingsSheet } from './SettingsSheet';
import { TodayTab } from './TodayTab';
import { usePopupState } from './usePopupState';

type Section = 'today' | 'checks';
const SECTIONS: Array<TabItem<Section>> = [
  { key: 'today', label: 'Today', icon: 'house' },
  { key: 'checks', label: 'Checks', icon: 'list' },
];

/** The popup: the brand and settings on top, with the intro above Today; then the Today and Checks sections, and settings over
both. */
export function App() {
  const { ready, settings, history, money } = usePopupState();
  const [section, setSection] = useState<Section>('today');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsButton = useRef<HTMLButtonElement>(null);
  const settingsWasOpen = useRef(false);

  /** Focus goes back to the Settings button once the sheet has closed and the popup behind it can take focus again. */
  useEffect(() => {
    if (!settingsOpen && settingsWasOpen.current) settingsButton.current?.focus();
    settingsWasOpen.current = settingsOpen;
  }, [settingsOpen]);

  const stats = todayStats(history);

  return (
    <div class="app">
      <header class={section === 'today' ? 'top with-intro' : 'top'} inert={settingsOpen}>
        <div class="brand-row">
          <span class="brand">
            <BrandMark size={30} live />
            <Wordmark />
          </span>
          <button ref={settingsButton} type="button" class="icon-button" onClick={() => setSettingsOpen(true)} aria-label="Settings" title="Settings">
            <Icon name="gear" size={17} />
          </button>
        </div>
        {section === 'today' && <Intro />}
      </header>
      <section class="sections" inert={settingsOpen}>
        <Tabs items={SECTIONS} selected={section} onSelect={setSection} look="section" label="Sections">
          {!ready ? null : section === 'today' ? <TodayTab history={history} stats={stats} money={money} /> : <ChecksTab history={history} money={money} />}
        </Tabs>
      </section>
      {/** Each change writes every setting, so the sheet waits for the saved ones; the defaults would overwrite them. */}
      {settingsOpen && ready && <SettingsSheet settings={settings} historyCount={history.length} onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}
