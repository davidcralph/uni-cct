/**
 * Author: David Ralph
 * Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
 * Note: AI utilised for logic scaffolding and structural prototyping.
 * Final implementation, refactoring, and debugging performed by the author.
 */
import { expect, test } from 'bun:test';

process.env.AWS_REGION ??= 'us-east-1';
const { handler } = await import('../src/handler.js');

test('rejects empty body', async () => {
  const res = await handler({});
  expect(res.statusCode).toBe(400);
});
