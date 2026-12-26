/**
 * Author: David Ralph
 * Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
 * Note: AI utilised for logic scaffolding and structural prototyping.
 * Final implementation, refactoring, and debugging performed by the author.
 */
const encoder = new TextEncoder();

function truncateUtf8(text, maxBytes) {
  const { read } = encoder.encodeInto(text, new Uint8Array(maxBytes));
  return { text: text.slice(0, read), truncated: read < text.length };
}

function splitBytes(text, maxBytes) {
  const parts = [];
  for (let rest = text; rest; rest = rest.slice(parts.at(-1).length)) {
    parts.push(truncateUtf8(rest, maxBytes).text);
  }

  return parts;
}

const round = (n, places = 3) => {
  return n === undefined ? null : Math.round(n * 10 ** places) / 10 ** places;
};

export { truncateUtf8, splitBytes, round };
