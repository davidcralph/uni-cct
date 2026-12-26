/**
 * Author: David Ralph
 * Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
 * Note: AI utilised for logic scaffolding and structural prototyping.
 * Final implementation, refactoring, and debugging performed by the author.
 */
import { describe, expect, test } from 'bun:test';
import { splitBytes, truncateUtf8 } from '../src/util.js';

describe('truncateUtf8', () => {
  test('leaves short text alone', () => {
    expect(truncateUtf8('hello', 10)).toEqual({ text: 'hello', truncated: false });
  });

  test('never splits a multi-byte character', () => {
    expect(truncateUtf8('éé', 3)).toEqual({ text: 'é', truncated: true });
  });
});

describe('splitBytes', () => {
  test('keeps every part within the byte limit and loses no text', () => {
    const text = 'short line\n' + '€'.repeat(50) + '\nend';
    const parts = splitBytes(text, 40);

    for (const part of parts) {
      expect(Buffer.byteLength(part)).toBeLessThanOrEqual(40);
    }

    expect(parts.join('')).toBe(text);
  });
});
