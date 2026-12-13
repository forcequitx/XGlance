import { render } from 'preact';

import '@/styles/popup.css';

import { App } from '@/components/popup/App';
import { syncPageTheme } from '@/lib/theme';

const root = document.getElementById('app')!;
root.className = 'xg';
void syncPageTheme(root).then(() => render(<App />, root));
