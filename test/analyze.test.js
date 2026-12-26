/**
 * Author: David Ralph
 * Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
 * Note: AI utilised for logic scaffolding and structural prototyping.
 * Final implementation, refactoring, and debugging performed by the author.
 */
import { describe, expect, test } from 'bun:test';
import { PDFDocument } from 'pdf-lib';

import { analyze, cannedAws, count, fakeClaude, fixture, page } from './fakes.js';

const PNG = fixture('pixel.png');

async function pdfWithPages(count) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < count; i++) doc.addPage();
  return Buffer.from(await doc.save());
}

describe('analyzeFile', () => {
  test('english text gets a summary and Comprehend analysis, no translation', async () => {
    const aws = cannedAws();
    const result = await analyze('Hello world\nhello again', 'greeting.txt', { aws });

    expect(result.metadata).toMatchObject({
      filename: 'greeting.txt',
      size: 23,
      mimeType: null,
      extensionMismatch: false,
    });

    expect(result.metadata.sha256).toHaveLength(64);
    expect(result.text).toEqual({ source: 'file' });
    expect(result.summary).toBe('A short greeting.');
    expect(result.language).toEqual({ code: 'en', score: 0.99 });

    expect(result.sentiment).toEqual({
      sentiment: 'POSITIVE',
      scores: { positive: 0.9, negative: 0.02, neutral: 0.07, mixed: 0.01 },
    });

    expect(result.entities).toEqual({
      total: 2,
      unique: 1,
      top: [{ text: 'Acme', type: 'ORGANIZATION', count: 2 }],
    });

    expect(result.pii).toEqual({ total: 1, types: { EMAIL: 1 } });
    expect(result.keyPhrases).toEqual({
      total: 3,
      unique: 2,
      top: [
        { text: 'the invoice', count: 2 },
        { text: 'a total', count: 1 },
      ],
    });

    expect(result.toxicity).toEqual({
      maxToxicity: 0.1,
      flaggedSegments: 0,
      segments: 1,
      labels: { PROFANITY: 0.05 },
    });

    expect(result.translation).toBeUndefined();
    expect(result.image).toBeUndefined();
    expect(aws.calls).not.toContain('AnalyzeDocumentCommand');
  });

  test('non-english text is translated; PII skipped for unsupported language', async () => {
    const result = await analyze('Bonjour le monde', 'fr.txt', { aws: cannedAws('fr') });

    expect(result.translation).toEqual({ from: 'fr', to: 'en', text: 'EN(Bonjour le monde)' });
    expect(result.pii).toEqual({ skipped: 'Language "fr" not supported' });
    expect(result.toxicity).toEqual({ skipped: 'Language "fr" not supported' });
    expect(result.keyPhrases.total).toBe(3);
    expect(result.sentiment.sentiment).toBe('POSITIVE');
  });

  test('large text: AWS gets the first 5 KB in one call per API', async () => {
    const aws = cannedAws();
    const result = await analyze(('x'.repeat(99) + '\n').repeat(1500), 'big.txt', { aws }); // 150 KB

    expect(result.text.awsSample).toBe('First 5 KB sent to Comprehend and Translate (cost cap)');
    expect(count(aws, 'DetectSentimentCommand')).toBe(1);
    expect(count(aws, 'DetectEntitiesCommand')).toBe(1);

    expect(result.toxicity.segments).toBe(5);
    expect(count(aws, 'DetectToxicContentCommand')).toBe(1);
  });

  test('png gets image analysis, plain OCR and a summary of the OCR text', async () => {
    const aws = cannedAws();
    const claude = fakeClaude('An invoice.');
    const result = await analyze(PNG, 'pixel.png', { aws, claude });

    expect(result.metadata).toMatchObject({ mimeType: 'image/png', extensionMismatch: false });
    expect(result.image).toMatchObject({ width: 1, height: 1, format: 'png' });
    expect(result.scene).toEqual({
      labels: [{ name: 'Pattern', confidence: 91.2 }],
      quality: { brightness: 80, sharpness: 50.6, contrast: 30 },
      dominantColors: [{ hex: '#ffffff', name: 'white', percent: 100 }],
    });

    expect(result.faces.faces[0]).toMatchObject({
      confidence: 99.9,
      ageRange: { low: 25, high: 35 },
      emotion: 'HAPPY',
      smile: true,
      eyesOpen: true,
      beard: null,
    });

    expect(result.location).toBeUndefined();
    expect(result.moderation).toEqual({ flagged: false, labels: [] });

    expect(result.document).toEqual({ pages: 1, lines: 1, text: 'Invoice from Acme' });
    expect(aws.calls).not.toContain('AnalyzeDocumentCommand');
    expect(result.text.source).toBe('ocr');
    expect(result.summary).toBe('An invoice.');
    expect(claude.requests[0].messages[0].content).toContain('Invoice from Acme');
  });

  test('image without text skips text analysis and the summary', async () => {
    const aws = cannedAws('en', { DetectDocumentTextCommand: () => ({ Blocks: page([]) }) });
    const result = await analyze(PNG, 'pixel.png', { aws });

    expect(result.document).toEqual({ pages: 1, lines: 0, text: '' });
    expect(result.text).toBeUndefined();
    expect(result.language).toBeUndefined();
    expect(result.summary).toBeUndefined();
  });

  test('moderation flags unsafe content', async () => {
    const aws = cannedAws('en', {
      DetectModerationLabelsCommand: () => ({
        ModerationLabels: [{ Name: 'Violence', ParentName: '', Confidence: 88.88 }],
      }),
    });

    const result = await analyze(PNG, 'pixel.png', { aws });
    expect(result.moderation).toEqual({
      flagged: true,
      labels: [{ name: 'Violence', parent: null, confidence: 88.9 }],
    });
  });

  test('multi-page PDF is fully analysed one page at a time', async () => {
    const aws = cannedAws();
    const result = await analyze(await pdfWithPages(3), 'doc.pdf', { aws });

    expect(count(aws, 'AnalyzeDocumentCommand')).toBe(3);
    expect(aws.calls).not.toContain('DetectDocumentTextCommand');
    expect(result.document).toMatchObject({ pages: 3, lines: 3, fullAnalysisPages: 3 });
    expect(result.document.capped).toBeUndefined();
    expect(result.document.text).toBe(
      'Invoice from Acme\n\nInvoice from Acme\n\nInvoice from Acme',
    );

    expect(result.document.forms).toEqual(
      [1, 2, 3].map((page) => ({ key: 'Invoice No:', value: '42', confidence: 97.3, page })),
    );

    expect(result.document.tables[0]).toEqual({
      page: 1,
      rows: 1,
      columns: 2,
      cells: [['Invoice', 'SELECTED']],
    });

    expect(result.scene).toBeUndefined();
  });

  test('long PDF: full analysis on 5 pages, plain OCR to page 20, nothing after', async () => {
    const aws = cannedAws();
    const result = await analyze(await pdfWithPages(22), 'long.pdf', { aws });

    expect(count(aws, 'AnalyzeDocumentCommand')).toBe(5);
    expect(count(aws, 'DetectDocumentTextCommand')).toBe(15);
    expect(result.document).toMatchObject({
      pages: 22,
      lines: 20,
      fullAnalysisPages: 5,
      capped: 'Only the first 20 pages are analysed (cost cap)',
    });
    expect(result.document.forms).toHaveLength(5);
  });

  test("a PDF with no text isn't sent to Claude", async () => {
    const claude = fakeClaude();
    const aws = cannedAws('en', { AnalyzeDocumentCommand: () => ({ Blocks: page([]) }) });
    const result = await analyze(await pdfWithPages(2), 'scan.pdf', { aws, claude });

    expect(claude.requests).toHaveLength(0);
    expect(result.summary).toBeUndefined();
  });

  test('extension mismatch is flagged, with .jpeg and .jpg treated as the same', async () => {
    expect((await analyze(PNG, 'photo.jpg')).metadata.extensionMismatch).toBe(true);
    expect((await analyze(fixture('photo.jpg'), 'photo.jpeg')).metadata).toMatchObject({
      mimeType: 'image/jpeg',
      extensionMismatch: false,
    });
  });

  test('analyzer failure is reported without failing the request', async () => {
    const claude = fakeClaude(async () => {
      throw new Error('access denied');
    });

    const aws = cannedAws('en', {
      DetectEntitiesCommand: () => {
        throw new Error('throttled');
      },
    });

    const result = await analyze('some text', 'a.txt', { aws, claude });

    expect(result.summary).toEqual({ error: 'access denied' });
    expect(result.entities).toEqual({ error: 'throttled' });
    expect(result.sentiment.sentiment).toBe('POSITIVE');
  });

  test('summary gets only the first 10 KB of large text', async () => {
    const claude = fakeClaude();
    await analyze('a'.repeat(300_000), 'big.txt', { claude });

    const { content } = claude.requests[0].messages[0];
    expect(content.length).toBeLessThan(10_200);
    expect(content).toContain('note="only the beginning of the file"');
  });

  test('entropy separates text from random bytes', async () => {
    const text = await analyze('aaaa bbbb', 'a.txt');
    const random = await analyze(crypto.getRandomValues(Buffer.alloc(100_000)), 'blob.bin');

    expect(text.metadata.likelyCompressedOrEncrypted).toBe(false);
    expect(random.metadata.likelyCompressedOrEncrypted).toBe(true);
  });

  test('refusal is reported as an error', async () => {
    const claude = fakeClaude(async () => ({
      stop_reason: 'refusal',
      stop_details: { category: 'cyber' },
      content: [],
    }));

    const result = await analyze('text', 'a.txt', { claude });
    expect(result.summary.error).toContain('cyber');
  });
});
