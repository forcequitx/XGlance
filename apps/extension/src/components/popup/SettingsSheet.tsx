import { BRAND } from '@xglance/shared/brand';
import { CURRENCIES, type Currency } from '@xglance/shared/format';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

import { Icon, type IconName } from '@/components/Icon';
import { historyItem, settingsItem, type Settings } from '@/lib/storage';

type ToggleKey = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];

/** A setting's icon, title and the line under it. */
function SettingText({ icon, title, help, titleId }: { icon: IconName; title: string; help?: string; titleId?: string }) {
  return (
    <>
      <span class="set-icon">
        <Icon name={icon} size={16} />
      </span>
      <span class="set-text">
        <span class="set-title" id={titleId}>
          {title}
        </span>
        {help && <span class="set-help">{help}</span>}
      </span>
    </>
  );
}

/** An on/off setting as a switch row. */
function ToggleSetting({ settings, setting, icon, title, help }: { settings: Settings; setting: ToggleKey; icon: IconName; title: string; help: string }) {
  const id = `set-${setting}`;
  return (
    <label class="set-row" for={id}>
      <SettingText icon={icon} title={title} help={help} />
      <input id={id} class="switch" type="checkbox" role="switch" checked={settings[setting]} onChange={(e) => void settingsItem.setValue({ ...settings, [setting]: (e.target as HTMLInputElement).checked })} />
    </label>
  );
}

/** A setting with a few named choices, as a row of radio buttons. */
function ChoiceSetting<K extends 'theme' | 'directionColors'>({ settings, setting, icon, title, options }: { settings: Settings; setting: K; icon: IconName; title: string; options: Array<[Settings[K], string]> }) {
  return (
    <div class="set-row column">
      <SettingText icon={icon} title={title} titleId={`set-${setting}`} />
      <div class="capsule" role="radiogroup" aria-labelledby={`set-${setting}`}>
        {options.map(([value, label]) => (
          <label key={String(value)}>
            <input type="radio" name={setting} value={String(value)} checked={settings[setting] === value} onChange={() => void settingsItem.setValue({ ...settings, [setting]: value })} />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

function SettingsGroup({ title, children }: { title: string; children: ComponentChildren }) {
  return (
    <section class="set-group" aria-label={title}>
      <span class="set-label">{title}</span>
      {children}
    </section>
  );
}

/** Settings as a modal sheet over the popup: focus starts on Back, and Escape closes it. */
export function SettingsSheet({ settings, historyCount, onClose }: { settings: Settings; historyCount: number; onClose: () => void }) {
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => back.current?.focus(), []);
  return (
    <div class="settings" role="dialog" aria-modal="true" aria-label="Settings" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div class="settings-head">
        <button ref={back} type="button" class="icon-button" onClick={onClose} aria-label="Back">
          <Icon name="chevronLeft" size={17} />
        </button>
        <b>Settings</b>
      </div>
      <div class="settings-body slim-scroll">
        <SettingsGroup title="On X">
          <ToggleSetting settings={settings} setting="checksOnPosts" icon="xLogo" title="Token checks under posts" help={`${BRAND} adds a token check under each post that names a Solana token.`} />
          <ToggleSetting settings={settings} setting="startExpanded" icon="expand" title="Open token checks in full" help="Token checks start open instead of as one line." />
        </SettingsGroup>
        <SettingsGroup title="Look">
          <ChoiceSetting settings={settings} setting="theme" icon="moon" title="Theme" options={[['system', 'System'], ['light', 'Light'], ['dark', 'Dark']]} />
          <ChoiceSetting settings={settings} setting="directionColors" icon="palette" title="Up and down colours" options={[['green-red', 'Green and red'], ['blue-orange', 'Blue and orange']]} />
          <label class="set-row" for="set-currency">
            <SettingText icon="coins" title="Currency" help="Prices and liquidity are shown in this currency." />
            <select id="set-currency" class="select" value={settings.currency} onChange={(e) => void settingsItem.setValue({ ...settings, currency: (e.target as HTMLSelectElement).value as Currency })}>
              {CURRENCIES.map((currency) => (
                <option key={currency} value={currency}>
                  {currency}
                </option>
              ))}
            </select>
          </label>
        </SettingsGroup>
        <SettingsGroup title="Data">
          <div class="set-row">
            <SettingText icon="history" title="Token check history" help={`${historyCount} token check${historyCount === 1 ? ' is' : 's are'} kept on this device.`} />
            <button type="button" class="button outline sm" onClick={() => void historyItem.setValue([])} disabled={!historyCount}>
              <Icon name="trash" size={13} />
              Clear
            </button>
          </div>
          <p class="set-help about">
            Prices, pools and token data provided by CoinGecko. Wallets a post’s author linked themselves come from a separate wallet-lookup service. {BRAND} never asks for your wallet, keys or seed phrase.
          </p>
        </SettingsGroup>
      </div>
    </div>
  );
}
