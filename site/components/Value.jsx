/**
 * Author: David Ralph
 * Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
 * Note: AI utilised for logic scaffolding and structural prototyping.
 * Final implementation, refactoring, and debugging performed by the author.
 */
/** @jsxImportSource preact */
import { words } from '../format.js';

function Value({ value }) {
  if (
    value === null ||
    value === undefined ||
    value === '' ||
    (Array.isArray(value) && !value.length)
  ) {
    return <span>none</span>;
  }

  if (typeof value !== 'object') {
    const text = String(value);
    return text.length > 160 ? <pre>{text}</pre> : <span>{text}</span>;
  }

  if (Array.isArray(value)) {
    if (value.every((item) => typeof item !== 'object')) {
      return <span>{value.join(', ')}</span>;
    }

    if (value.every(Array.isArray)) {
      return (
        <table>
          <tbody>
            {value.map((row) => (
              <tr>
                {row.map((cell) => (
                  <td>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
    }

    if (value.every((item) => item && typeof item === 'object')) {
      return <Table rows={value} />;
    }
  }

  const entries = Object.entries(value).filter(([, item]) => item !== undefined);

  return (
    <dl>
      {entries.map(([key, item]) => [
        <dt>{words(key)}</dt>,
        <dd>
          <Value value={item} />
        </dd>,
      ])}
    </dl>
  );
}

function Table({ rows }) {
  const columns = [...new Set(rows.flatMap(Object.keys))];

  return (
    <table>
      <thead>
        <tr>
          {columns.map((column) => (
            <th>{words(column)}</th>
          ))}
        </tr>
      </thead>

      <tbody>
        {rows.slice(0, 100).map((row) => (
          <tr>
            {columns.map((column) => (
              <td>
                <Value value={row[column]} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export { Value };
