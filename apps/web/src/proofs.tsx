import '@fontsource-variable/figtree';
import '@fontsource-variable/outfit';
import { render } from 'preact';

import './styles/site.css';

import { ProofsPage } from './ProofsPage';

render(<ProofsPage />, document.getElementById('app')!);
