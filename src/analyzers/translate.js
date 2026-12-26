/**
 * Author: David Ralph
 * Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
 * Note: AI utilised for logic scaffolding and structural prototyping.
 * Final implementation, refactoring, and debugging performed by the author.
 */
import { TranslateTextCommand } from '@aws-sdk/client-translate';

async function translateToEnglish(text, language, translate) {
  const { TranslatedText } = await translate.send(
    new TranslateTextCommand({
      Text: text,
      SourceLanguageCode: language,
      TargetLanguageCode: 'en',
    }),
  );

  return {
    from: language,
    to: 'en',
    text: TranslatedText,
  };
}

export { translateToEnglish };
