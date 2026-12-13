import '@fontsource-variable/figtree';
import '@fontsource-variable/outfit';
import { render } from 'preact';

import './styles/site.css';

import { App } from './App';
import { startSmoothScroll } from './lib/smooth-scroll';

render(<App />, document.getElementById('app')!);
startSmoothScroll();
