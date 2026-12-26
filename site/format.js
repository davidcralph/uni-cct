/**
 * Author: David Ralph
 * Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
 * Note: AI utilised for logic scaffolding and structural prototyping.
 * Final implementation, refactoring, and debugging performed by the author.
 */
const words = (key) => {
  return key.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
};

const size = (bytes) => {
  if (bytes < 1000) return `${bytes} bytes`;
  if (bytes < 1_000_000) return `${Math.round(bytes / 1000)} KB`;

  return `${(bytes / 1_000_000).toFixed(1)} MB`;
};

export { words, size };
