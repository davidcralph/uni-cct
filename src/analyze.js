/**
 * Author: David Ralph
 * Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
 * Note: AI utilised for logic scaffolding and structural prototyping.
 * Final implementation, refactoring, and debugging performed by the author.
 */
import { isUtf8 } from 'node:buffer';

import { analyzeMetadata } from './analyzers/metadata.js';
import {
  analyzeImage,
  detectFaces,
  detectModeration,
  detectScene,
  LABEL_MIME_TYPES,
} from './analyzers/image.js';

import { locateImage } from './analyzers/location.js';
import { analyzeDocument, DOCUMENT_MIME_TYPES } from './analyzers/document.js';

import {
  detectEntities,
  detectKeyPhrases,
  detectLanguage,
  detectPii,
  detectSentiment,
  detectToxicity,
} from './analyzers/comprehend.js';

import { translateToEnglish } from './analyzers/translate.js';
import { summarize } from './analyzers/summary.js';
import { analyzeMedia } from './analyzers/media.js';
import { prepareAudio, transcribe, TRANSCRIBE_MIME_TYPES } from './analyzers/transcribe.js';
import { describeVideo, videoFormat } from './analyzers/video.js';

import { truncateUtf8 } from './util.js';

const MAX_AWS_TEXT_BYTES = 5_000;

const decodeText = (buffer) => {
  return !buffer.includes(0) && isUtf8(buffer) ? buffer.toString('utf8') : null;
};

async function attempt(fn) {
  try {
    return await fn();
  } catch (err) {
    return { error: err.message };
  }
}

async function runAll(tasks) {
  const entries = Object.entries(tasks).filter(([, task]) => task);
  const results = await Promise.all(entries.map(([, task]) => attempt(task)));

  return Object.fromEntries(entries.map(([name], i) => [name, results[i]]));
}

async function analyzeFile(buffer, filename, clients) {
  const metadata = await analyzeMetadata(buffer, filename);
  const { mimeType: mime, detectedExtension } = metadata;

  const isMedia = mime?.startsWith('audio/') || mime?.startsWith('video/');
  const media = isMedia ? await attempt(() => analyzeMedia(buffer, mime)) : undefined;

  const imageWork = mime?.startsWith('image/') ? analyzeImage(buffer) : null;
  const rekognize = (fn) => LABEL_MIME_TYPES.has(mime) && (() => fn(buffer, clients.rekognition));
  const format = videoFormat(detectedExtension);

  const result = {
    metadata,
    media,
    ...(await runAll({
      image: imageWork && (() => imageWork),
      location: imageWork && (() => locateImage(imageWork, clients.geoPlaces)),
      scene: rekognize(detectScene),
      faces: rekognize(detectFaces),
      moderation: rekognize(detectModeration),
      document:
        DOCUMENT_MIME_TYPES.has(mime) && (() => analyzeDocument(buffer, mime, clients.textract)),
      transcript:
        TRANSCRIBE_MIME_TYPES.has(mime) &&
        (() => {
          const audio = prepareAudio(buffer, mime, media);
          return audio.skipped ? audio : transcribe(audio, clients.transcribe);
        }),
      video:
        format &&
        media?.hasVideo !== false &&
        (() => describeVideo(buffer, format, clients.nova, clients.videoModelId)),
    })),
  };

  const sources = [
    ['file', decodeText(buffer)],
    ['ocr', result.document?.text],
    ['transcript', result.transcript?.text],
  ];

  const [source, text] = sources.find(([, candidate]) => candidate?.trim()) ?? [];
  if (!text) return result;

  const sample = truncateUtf8(text, MAX_AWS_TEXT_BYTES);
  const [language, summary] = await Promise.all([
    analyzeLanguage(sample.text, clients),
    attempt(() => summarize(text, filename, clients.claude, clients.modelId)),
  ]);

  result.text = {
    source,
    awsSample: sample.truncated
      ? `First ${MAX_AWS_TEXT_BYTES / 1000} KB sent to Comprehend and Translate (cost cap)`
      : undefined,
  };

  return Object.assign(result, language, { summary });
}

async function analyzeLanguage(text, { comprehend, translate }) {
  const language = await attempt(() => detectLanguage(text, comprehend));
  if (!language.code) {
    return { language };
  }

  const run =
    (fn, client = comprehend) =>
    () => {
      return fn(text, language.code, client);
    };

  return {
    language,
    ...(await runAll({
      sentiment: run(detectSentiment),
      entities: run(detectEntities),
      keyPhrases: run(detectKeyPhrases),
      pii: run(detectPii),
      toxicity: run(detectToxicity),
      translation: language.code !== 'en' && run(translateToEnglish, translate),
    })),
  };
}

export { analyzeFile };
