/**
 * Author: David Ralph
 * Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
 * Note: AI utilised for logic scaffolding and structural prototyping.
 * Final implementation, refactoring, and debugging performed by the author.
 */
/** @jsxImportSource preact */
import { render } from 'preact';

import '@picocss/pico/css/pico.classless.min.css';
import './styles/global.css';

import { App } from './components/App.jsx';

render(<App />, document.getElementById('app'));
