/**
 * Author: David Ralph
 * Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
 * Note: AI utilised for logic scaffolding and structural prototyping.
 * Final implementation, refactoring, and debugging performed by the author.
 */
import { parseBuffer } from 'music-metadata';

import { round } from '../util.js';

async function analyzeMedia(buffer, mimeType) {
  const { format, common } = await parseBuffer(buffer, { mimeType });

  return {
    container: format.container ?? null,
    codec: format.codec ?? null,
    durationSeconds: round(format.duration, 2),

    bitrate: format.bitrate ? Math.round(format.bitrate) : null,
    sampleRate: format.sampleRate ?? null,
    channels: format.numberOfChannels ?? null,
    bitsPerSample: format.bitsPerSample ?? null,

    lossless: format.lossless ?? null,
    hasVideo: format.trackInfo?.some((track) => track.video) ?? null,

    tags: {
      title: common.title ?? null,
      artist: common.artist ?? null,
      album: common.album ?? null,
      year: common.year ?? null,
      genre: common.genre ?? null,
    },
  };
}

export { analyzeMedia };
