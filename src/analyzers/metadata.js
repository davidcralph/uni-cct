/**
 * Author: David Ralph
 * Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
 * Note: AI utilised for logic scaffolding and structural prototyping.
 * Final implementation, refactoring, and debugging performed by the author.
 */
import { createHash } from 'node:crypto';
import { fileTypeFromBuffer } from 'file-type';

import { round } from '../util.js';

const EXTENSION_ALIASES = { jpeg: 'jpg', tiff: 'tif' };

async function analyzeMetadata(buffer, filename) {
  const detected = await fileTypeFromBuffer(buffer);
  const extension = filename?.includes('.') ? filename.split('.').pop().toLowerCase() : null;
  const normalized = EXTENSION_ALIASES[extension] ?? extension;

  return {
    filename: filename ?? null,
    size: buffer.length,
    sha256: createHash('sha256').update(buffer).digest('hex'),
    mimeType: detected?.mime ?? null,
    detectedExtension: detected?.ext ?? null,
    extension,
    extensionMismatch: Boolean(detected && extension && detected.ext !== normalized),
    ...entropyOf(buffer),
  };
}

function entropyOf(buffer) {
  const counts = new Array(256).fill(0);
  for (const byte of buffer) {
    counts[byte]++;
  }

  let entropy = 0;

  for (const n of counts) {
    if (n) {
      entropy -= (n / buffer.length) * Math.log2(n / buffer.length);
    }
  }

  return {
    entropy: round(entropy),
    likelyCompressedOrEncrypted: entropy > 7.5,
  };
}

export { analyzeMetadata };
