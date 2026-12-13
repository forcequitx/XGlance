import { render } from 'preact';

import '@/styles/welcome.css';

import { Welcome } from '@/components/welcome/Welcome';
import { syncPageTheme } from '@/lib/theme';

const root = document.getElementById('app')!;
root.className = 'xg';
void syncPageTheme(root).then(() => render(<Welcome />, root));
