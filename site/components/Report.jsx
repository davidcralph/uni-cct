/**
 * Author: David Ralph
 * Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
 * Note: AI utilised for logic scaffolding and structural prototyping.
 * Final implementation, refactoring, and debugging performed by the author.
 */
/** @jsxImportSource preact */
import { Section, SECTIONS } from './Section.jsx';

function Report({ result }) {
  const { summary } = result;
  const names = [
    ...Object.keys(SECTIONS),
    ...Object.keys(result).filter((name) => !(name in SECTIONS) && name !== 'summary'),
  ];

  return (
    <section>
      {typeof summary === 'string' && summary && <p>{summary}</p>}
      {names
        .filter((name) => result[name] !== undefined)
        .map((name) => (
          <Section name={name} value={result[name]} />
        ))}
      {summary?.error && <Section name="summary" value={summary} />}

      <details>
        <summary>Raw response</summary>
        <pre>{JSON.stringify(result, null, 2)}</pre>
      </details>
    </section>
  );
}

export { Report };
