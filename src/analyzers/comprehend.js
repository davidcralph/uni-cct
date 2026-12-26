/**
 * Author: David Ralph
 * Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
 * Note: AI utilised for logic scaffolding and structural prototyping.
 * Final implementation, refactoring, and debugging performed by the author.
 */
import {
  DetectDominantLanguageCommand,
  DetectEntitiesCommand,
  DetectKeyPhrasesCommand,
  DetectPiiEntitiesCommand,
  DetectSentimentCommand,
  DetectToxicContentCommand,
} from '@aws-sdk/client-comprehend';
import { round, splitBytes } from '../util.js';

const TOXICITY_SEGMENT_BYTES = 1_000;

const NLP_LANGUAGES = new Set([
  'en',
  'es',
  'fr',
  'de',
  'it',
  'pt',
  'ar',
  'hi',
  'ja',
  'ko',
  'zh',
  'zh-TW',
]);
const PII_LANGUAGES = new Set(['en', 'es']);

const only = (languages, fn) => {
  return (text, language, comprehend) => {
    return languages.has(language)
      ? fn(text, language, comprehend)
      : { skipped: `Language "${language}" not supported` };
  };
};

const send = (comprehend, Command, text, language) => {
  return comprehend.send(new Command({ Text: text, LanguageCode: language }));
};

async function detectLanguage(text, comprehend) {
  const { Languages = [] } = await comprehend.send(
    new DetectDominantLanguageCommand({ Text: text }),
  );

  return { code: Languages[0]?.LanguageCode ?? null, score: round(Languages[0]?.Score) };
}

function countBy(items, keyOf, make) {
  const groups = [...Map.groupBy(items, keyOf).values()];

  const unique = groups
    .map((group) => ({ ...make(group[0]), count: group.length }))
    .sort((a, b) => b.count - a.count);

  return { total: items.length, unique: unique.length, top: unique.slice(0, 50) };
}

const detectSentiment = only(NLP_LANGUAGES, async (text, language, comprehend) => {
  const { Sentiment, SentimentScore } = await send(
    comprehend,
    DetectSentimentCommand,
    text,
    language,
  );

  const scores = Object.fromEntries(
    Object.entries(SentimentScore).map(([key, score]) => [key.toLowerCase(), round(score)]),
  );

  return { sentiment: Sentiment, scores };
});

const detectEntities = only(NLP_LANGUAGES, async (text, language, comprehend) => {
  const { Entities = [] } = await send(comprehend, DetectEntitiesCommand, text, language);

  return countBy(
    Entities,
    (e) => `${e.Type}:${e.Text.toLowerCase()}`,
    (e) => ({ text: e.Text, type: e.Type }),
  );
});

const detectKeyPhrases = only(NLP_LANGUAGES, async (text, language, comprehend) => {
  const { KeyPhrases = [] } = await send(comprehend, DetectKeyPhrasesCommand, text, language);

  return countBy(
    KeyPhrases,
    (p) => p.Text.toLowerCase(),
    (p) => ({ text: p.Text }),
  );
});

const detectPii = only(PII_LANGUAGES, async (text, language, comprehend) => {
  const { Entities = [] } = await send(comprehend, DetectPiiEntitiesCommand, text, language);
  const types = {};

  for (const { Type } of Entities) {
    types[Type] = (types[Type] ?? 0) + 1;
  }

  return { total: Entities.length, types };
});

const detectToxicity = only(new Set(['en']), async (text, language, comprehend) => {
  const segments = splitBytes(text, TOXICITY_SEGMENT_BYTES).filter((segment) => segment.trim());

  const { ResultList = [] } = await comprehend.send(
    new DetectToxicContentCommand({
      TextSegments: segments.map((Text) => ({ Text })),
      LanguageCode: language,
    }),
  );

  const labels = {};
  for (const { Labels = [] } of ResultList) {
    for (const { Name, Score } of Labels) {
      labels[Name] = Math.max(labels[Name] ?? 0, round(Score));
    }
  }

  return {
    maxToxicity: round(Math.max(0, ...ResultList.map((result) => result.Toxicity ?? 0))),
    flaggedSegments: ResultList.filter((result) => result.Toxicity >= 0.5).length,
    segments: ResultList.length,
    labels,
  };
});

export {
  detectLanguage,
  detectSentiment,
  detectEntities,
  detectKeyPhrases,
  detectPii,
  detectToxicity,
};
