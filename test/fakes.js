/**
 * Author: David Ralph
 * Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
 * Note: AI utilised for logic scaffolding and structural prototyping.
 * Final implementation, refactoring, and debugging performed by the author.
 */
import { readFileSync } from 'node:fs';
import { analyzeFile } from '../src/analyze.js';

const fixture = (name) => {
  return readFileSync(new URL(`./fixtures/${name}`, import.meta.url));
};

function fakeAws(responses = {}) {
  const calls = [];
  const inputs = {};

  return {
    calls,
    inputs,
    send: async (command) => {
      const name = command.constructor.name;
      calls.push(name);
      inputs[name] = command.input;
      return (responses[name] ?? (() => ({})))(command.input);
    },
  };
}

const count = (aws, name) => {
  return aws.calls.filter((call) => call === name).length;
};
const score = { Positive: 0.9, Negative: 0.02, Neutral: 0.07, Mixed: 0.01 };

function cannedAws(language = 'en', overrides = {}) {
  const sent = { audio: [], request: null };

  const aws = fakeAws({
    DetectLabelsCommand: () => ({
      Labels: [{ Name: 'Pattern', Confidence: 91.234 }],
      ImageProperties: {
        Quality: { Brightness: 80.04, Sharpness: 50.55, Contrast: 30 },
        DominantColors: [{ HexCode: '#ffffff', SimplifiedColor: 'white', PixelPercent: 99.99 }],
      },
    }),
    DetectFacesCommand: () => ({
      FaceDetails: [
        {
          Confidence: 99.9,
          AgeRange: { Low: 25, High: 35 },
          Emotions: [
            { Type: 'CALM', Confidence: 20 },
            { Type: 'HAPPY', Confidence: 75 },
          ],
          Smile: { Value: true },
          EyesOpen: { Value: true },
        },
      ],
    }),
    DetectModerationLabelsCommand: () => ({ ModerationLabels: [] }),
    AnalyzeDocumentCommand: () => ({ Blocks: page(documentBlocks()) }),
    DetectDocumentTextCommand: () => ({
      Blocks: page([{ Id: 'l1', BlockType: 'LINE', Text: 'Invoice from Acme' }]),
    }),
    DetectDominantLanguageCommand: () => ({ Languages: [{ LanguageCode: language, Score: 0.99 }] }),
    DetectSentimentCommand: () => ({ Sentiment: 'POSITIVE', SentimentScore: score }),
    DetectEntitiesCommand: () => ({
      Entities: [
        { Text: 'Acme', Type: 'ORGANIZATION' },
        { Text: 'acme', Type: 'ORGANIZATION' },
      ],
    }),
    DetectPiiEntitiesCommand: () => ({ Entities: [{ Type: 'EMAIL' }] }),
    DetectKeyPhrasesCommand: () => ({
      KeyPhrases: [{ Text: 'the invoice' }, { Text: 'The Invoice' }, { Text: 'a total' }],
    }),
    DetectToxicContentCommand: (input) => ({
      ResultList: input.TextSegments.map(() => ({
        Toxicity: 0.1,
        Labels: [{ Name: 'PROFANITY', Score: 0.05 }],
      })),
    }),
    TranslateTextCommand: (input) => ({ TranslatedText: `EN(${input.Text})` }),
    ReverseGeocodeCommand: () => ({
      ResultItems: [
        {
          Title: 'Westminster Bridge',
          Distance: 12,
          Address: {
            Label: 'Westminster Bridge, London',
            Locality: 'London',
            Country: { Name: 'United Kingdom' },
          },
        },
      ],
    }),
    SearchNearbyCommand: () => ({
      ResultItems: [
        { Title: 'Big Ben', Distance: 150, Categories: [{ Name: 'Landmark', Primary: true }] },
      ],
    }),
    StartStreamTranscriptionCommand: async ({ AudioStream, ...request }) => {
      sent.request = request;

      for await (const event of AudioStream) {
        sent.audio.push(event.AudioEvent.AudioChunk);
      }

      return {
        TranscriptResultStream: (async function* () {
          yield {
            TranscriptEvent: {
              Transcript: { Results: [{ IsPartial: true, Alternatives: [{ Transcript: 'hel' }] }] },
            },
          };
          yield {
            TranscriptEvent: {
              Transcript: {
                Results: [
                  {
                    IsPartial: false,
                    StartTime: 0.1234,
                    EndTime: 1.5,
                    LanguageCode: 'en-US',
                    Alternatives: [
                      { Transcript: 'Hello there.', Items: [{ Content: 'Hello', Speaker: '0' }] },
                    ],
                  },
                  {
                    IsPartial: false,
                    StartTime: 1.5,
                    EndTime: 2,
                    Alternatives: [{ Transcript: 'Hi.', Items: [{ Content: 'Hi', Speaker: '1' }] }],
                  },
                ],
              },
            },
          };
        })(),
      };
    },
    ConverseCommand: () => ({
      output: { message: { content: [{ text: 'A red square for one second.' }] } },
      stopReason: 'end_turn',
    }),
    ...overrides,
  });

  aws.sent = sent;
  return aws;
}

const page = (blocks) => {
  const root = {
    Id: 'page',
    BlockType: 'PAGE',
    Relationships: [{ Type: 'CHILD', Ids: blocks.map((block) => block.Id) }],
  };
  return [root, ...blocks].map((block) => ({
    Confidence: 99,
    Geometry: { BoundingBox: { Left: 0, Top: 0, Width: 1, Height: 1 }, Polygon: [] },
    ...block,
  }));
};

function documentBlocks() {
  return [
    { Id: 'l1', BlockType: 'LINE', Text: 'Invoice from Acme' },
    { Id: 'w1', BlockType: 'WORD', Text: 'Invoice' },
    { Id: 'w2', BlockType: 'WORD', Text: 'No:' },
    { Id: 'w3', BlockType: 'WORD', Text: '42' },
    {
      Id: 'k1',
      BlockType: 'KEY_VALUE_SET',
      EntityTypes: ['KEY'],
      Confidence: 95.55,
      Relationships: [
        { Type: 'CHILD', Ids: ['w1', 'w2'] },
        { Type: 'VALUE', Ids: ['v1'] },
      ],
    },
    {
      Id: 'v1',
      BlockType: 'KEY_VALUE_SET',
      EntityTypes: ['VALUE'],
      Relationships: [{ Type: 'CHILD', Ids: ['w3'] }],
    },
    { Id: 't1', BlockType: 'TABLE', Relationships: [{ Type: 'CHILD', Ids: ['c1', 'c2'] }] },
    {
      Id: 'c1',
      BlockType: 'CELL',
      RowIndex: 1,
      ColumnIndex: 1,
      Relationships: [{ Type: 'CHILD', Ids: ['w1'] }],
    },
    {
      Id: 'c2',
      BlockType: 'CELL',
      RowIndex: 1,
      ColumnIndex: 2,
      Relationships: [{ Type: 'CHILD', Ids: ['s1'] }],
    },
    { Id: 's1', BlockType: 'SELECTION_ELEMENT', SelectionStatus: 'SELECTED' },
  ];
}

function fakeClaude(reply = 'A short greeting.') {
  const requests = [];
  const create =
    typeof reply === 'function'
      ? reply
      : async () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: reply }] });

  return {
    requests,
    messages: { create: async (params) => (requests.push(params), create(params)) },
  };
}

const fakeClients = ({ aws = fakeAws(), claude = fakeClaude() } = {}) => {
  return {
    rekognition: aws,
    textract: aws,
    comprehend: aws,
    translate: aws,
    geoPlaces: aws,
    nova: aws,
    transcribe: aws,
    claude,
    modelId: 'test-model',
    videoModelId: 'test-video-model',
  };
};

const analyze = (file, name, { aws = cannedAws(), claude = fakeClaude() } = {}) => {
  return analyzeFile(
    typeof file === 'string' ? Buffer.from(file) : file,
    name,
    fakeClients({ aws, claude }),
  );
};

export { fixture, fakeAws, count, cannedAws, page, fakeClaude, fakeClients, analyze };
