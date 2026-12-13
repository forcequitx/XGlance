import { riseIn, useMotion } from '../lib/motion';
import { VIEWS } from '../lib/shots';
import { DotImage } from './DotImage';
import { Icon } from './Icon';

/** The download saves as xglance-chrome.zip, whose files sit at its top level, so unzipping it makes a folder of that name with
manifest.json directly inside: the folder Chrome's Load unpacked needs. */
const INSTALL = [
  'Unzip xglance-chrome.zip from your Downloads folder. This makes a folder named xglance-chrome.',
  'Open chrome://extensions in Chrome and turn on Developer mode, at the top right.',
  'Press Load unpacked and choose the xglance-chrome folder, such as Downloads/xglance-chrome. Pick the folder that has manifest.json directly inside, not the zip.',
  'Pin XGlance from the puzzle icon in the toolbar, then open x.com and scroll as usual.',
];

const DASHBOARD = VIEWS.find((view) => view.key === 'dashboard')!;

export function Download() {
  const scope = useMotion<HTMLElement>((section) => {
    riseIn(section.querySelectorAll('.download-main > *'), section);
    riseIn(section.querySelectorAll('.install-steps li'), section.querySelector('.install-steps')!);
  });
  return (
    <section class="section download" id="download" aria-labelledby="download-title" ref={scope}>
      <div class="wrap download-grid">
        <div class="download-main">
          <p class="kicker">Download</p>
          <h2 id="download-title" class="two-tone">
            Get XGlance for Chrome. <span>Free.</span>
          </h2>
          <p>It works on x.com only, and never asks for your wallet, keys or seed phrase.</p>
          <div class="download-action">
            <a class="button filled large" href={__EXTENSION_DOWNLOAD__.path} download>
              <Icon name="down" size={18} />
              Download for Chrome
            </a>
            <span class="faint small">
              Version {__EXTENSION_DOWNLOAD__.version} · {__EXTENSION_DOWNLOAD__.kb} KB zip
            </span>
          </div>
          <ol class="install-steps" aria-label="Install it in four steps">
            {INSTALL.map((step, i) => (
              <li key={step}>
                <span class="step-number" aria-hidden="true">
                  {i + 1}
                </span>
                <p>{step}</p>
              </li>
            ))}
          </ol>
        </div>
        <div class="download-shot">
          <DotImage light={DASHBOARD.shot} dark={DASHBOARD.dark!} />
        </div>
      </div>
    </section>
  );
}
