/**
 * Author: David Ralph
 * Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
 * Note: AI utilised for logic scaffolding and structural prototyping.
 * Final implementation, refactoring, and debugging performed by the author.
 */
import { AnalyzeDocumentCommand, DetectDocumentTextCommand } from '@aws-sdk/client-textract';
import { PDFDocument } from 'pdf-lib';
import pMap from 'p-map';
import { TextractDocument } from 'amazon-textract-response-parser';

import { round } from '../util.js';

const DOCUMENT_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/tiff', 'application/pdf']);

const PHOTO_MIME_TYPES = new Set(['image/jpeg', 'image/png']);

const FULL_ANALYSIS_PAGES = 5;
const MAX_PAGES = 20;

const MAX_FORMS = 200;
const MAX_TABLES = 20;
const MAX_TABLE_ROWS = 50;
const MAX_TABLE_COLUMNS = 20;

async function analyzeDocument(buffer, mimeType, textract) {
  const pdf = mimeType === 'application/pdf' ? await PDFDocument.load(buffer) : null;
  const pageCount = pdf?.getPageCount() ?? 1;
  const toAnalyse = Math.min(pageCount, MAX_PAGES);
  const photo = PHOTO_MIME_TYPES.has(mimeType);

  const pages = await pMap(
    [...Array(toAnalyse).keys()],
    async (i) => {
      const bytes = pageCount > 1 ? await extractPage(pdf, i) : buffer;
      const full = !photo && i < FULL_ANALYSIS_PAGES;

      const { Blocks = [] } = await textract.send(
        full
          ? new AnalyzeDocumentCommand({
              Document: { Bytes: bytes },
              FeatureTypes: ['FORMS', 'TABLES'],
            })
          : new DetectDocumentTextCommand({ Document: { Bytes: bytes } }),
      );
      return parsePage(Blocks, i + 1);
    },
    { concurrency: 4 },
  );

  const document = {
    pages: pageCount,
    capped:
      pageCount > MAX_PAGES
        ? `Only the first ${MAX_PAGES} pages are analysed (cost cap)`
        : undefined,
    lines: pages.reduce((sum, page) => sum + page.lines, 0),
    text: pages.map((page) => page.text).join('\n\n'),
  };

  if (photo) return document;

  return {
    ...document,
    fullAnalysisPages: Math.min(toAnalyse, FULL_ANALYSIS_PAGES),
    forms: pages.flatMap((page) => page.forms).slice(0, MAX_FORMS),
    tables: pages.flatMap((page) => page.tables).slice(0, MAX_TABLES),
  };
}

async function extractPage(pdf, index) {
  const doc = await PDFDocument.create();
  const [page] = await doc.copyPages(pdf, [index]);
  doc.addPage(page);

  return doc.save();
}

function parsePage(blocks, pageNumber) {
  const page = new TextractDocument({ Blocks: blocks }).pageNumber(1);
  const lines = page.listLines().map((line) => line.text);

  return {
    lines: lines.length,
    text: lines.join('\n'),
    forms: page.form.listFields(true).map((field) => ({
      key: field.key.text,
      value: field.value?.text ?? '',
      confidence: round(field.confidence, 1),
      page: pageNumber,
    })),

    tables: page.listTables().map((table) => ({
      page: pageNumber,
      rows: table.nRows,
      columns: table.nColumns,
      cells: table
        .listRows()
        .slice(0, MAX_TABLE_ROWS)
        .map((row) =>
          row
            .listCells()
            .slice(0, MAX_TABLE_COLUMNS)
            .map((cell) => cell.text),
        ),
    })),
  };
}

export { DOCUMENT_MIME_TYPES, analyzeDocument };
