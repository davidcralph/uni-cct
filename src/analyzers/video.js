/**
 * Author: David Ralph
 * Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
 * Note: AI utilised for logic scaffolding and structural prototyping.
 * Final implementation, refactoring, and debugging performed by the author.
 */
import { ConverseCommand } from '@aws-sdk/client-bedrock-runtime';

const VIDEO_FORMATS = {
  mp4: 'mp4',
  m4v: 'mp4',
  mov: 'mov',
  mkv: 'mkv',
  webm: 'webm',
  flv: 'flv',
  mpg: 'mpeg',
  '3gp': 'three_gp',
};

const PROMPT =
  'Describe this video for a file analysis report: the setting, people and objects (do not identify anyone), ' +
  'actions and events in order with approximate timestamps, and any on-screen text.';

const videoFormat = (extension) => {
  return VIDEO_FORMATS[extension];
};

async function describeVideo(buffer, format, bedrock, model) {
  const response = await bedrock.send(
    new ConverseCommand({
      modelId: model,
      messages: [
        {
          role: 'user',
          content: [
            { video: { format, source: { bytes: new Uint8Array(buffer) } } },
            { text: PROMPT },
          ],
        },
      ],
      inferenceConfig: { maxTokens: 1024 },
    }),
  );

  const text = (response.output?.message?.content ?? [])
    .map((block) => block.text ?? '')
    .join('')
    .trim();

  return {
    model,
    description: text || null,
    stopReason: response.stopReason ?? null,
  };
}

export { videoFormat, describeVideo };
