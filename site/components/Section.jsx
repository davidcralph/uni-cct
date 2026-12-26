/**
 * Author: David Ralph
 * Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
 * Note: AI utilised for logic scaffolding and structural prototyping.
 * Final implementation, refactoring, and debugging performed by the author.
 */
/** @jsxImportSource preact */
import { words } from '../format.js';
import { Value } from './Value.jsx';

const SECTIONS = {
  metadata: 'File',
  image: 'Image',
  scene: 'Labels and colours',
  faces: 'Faces',
  moderation: 'Unsafe content',
  location: 'Location',
  document: 'Document text',
  media: 'Audio and video format',
  transcript: 'Transcript',
  video: 'Video description',
  text: 'Text source',
  language: 'Language',
  sentiment: 'Sentiment',
  entities: 'Names, places and dates',
  keyPhrases: 'Key phrases',
  pii: 'Personal information',
  toxicity: 'Toxicity',
  translation: 'English translation',
};

function Section({ name, value }) {
  return (
    <details>
      <summary>
        {SECTIONS[name] ?? words(name)}{' '}
        {value?.error ? <small>Failed</small> : value?.skipped && <small>Skipped</small>}
      </summary>

      <div>{value?.error ?? value?.skipped ?? <Value value={value} />}</div>
    </details>
  );
}

export { SECTIONS, Section };
