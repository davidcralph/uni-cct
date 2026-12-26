/**
 * Author: David Ralph
 * Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
 * Note: AI utilised for logic scaffolding and structural prototyping.
 * Final implementation, refactoring, and debugging performed by the author.
 */
import { RekognitionClient } from '@aws-sdk/client-rekognition';
import { TextractClient } from '@aws-sdk/client-textract';
import { ComprehendClient } from '@aws-sdk/client-comprehend';
import { TranslateClient } from '@aws-sdk/client-translate';
import { GeoPlacesClient } from '@aws-sdk/client-geo-places';
import { BedrockRuntimeClient } from '@aws-sdk/client-bedrock-runtime';
import { TranscribeStreamingClient } from '@aws-sdk/client-transcribe-streaming';

import { AnthropicBedrockMantle } from '@anthropic-ai/bedrock-sdk';

import { analyzeFile } from './analyze.js';

const config = {
  maxAttempts: 4,
  retryMode: 'adaptive',
  requestHandler: { requestTimeout: 15_000 },
};

const clients = {
  rekognition: new RekognitionClient(config),
  textract: new TextractClient(config),
  comprehend: new ComprehendClient(config),
  translate: new TranslateClient(config),
  geoPlaces: new GeoPlacesClient(config),
  nova: new BedrockRuntimeClient({
    ...config,
    maxAttempts: 2,
    requestHandler: { requestTimeout: 120_000 },
  }),
  transcribe: new TranscribeStreamingClient({ maxAttempts: 1 }),
  claude: new AnthropicBedrockMantle({ timeout: 120_000, maxRetries: 1 }),
  modelId: process.env.MODEL_ID,
  videoModelId: process.env.VIDEO_MODEL_ID,
};

const json = (statusCode, body) => {
  return {
    statusCode,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  };
};

const handler = async (event) => {
  if (!event.body) {
    return json(400, { error: 'Send the file as the request body' });
  }

  const buffer = Buffer.from(event.body, event.isBase64Encoded ? 'base64' : 'utf8');
  return json(200, await analyzeFile(buffer, event.queryStringParameters?.filename, clients));
};

export { handler };
