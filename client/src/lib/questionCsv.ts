import type { QuestionInputDTO } from '@langrush/shared';

export interface ParsedBulkQuestions {
  questions: QuestionInputDTO[];
  /** Rows that looked like data but were missing columns / invalid answers. */
  skipped: number;
}

const HEADER_CELLS = new Set([
  'câu hỏi',
  'cau hoi',
  'question',
  'questions',
  'prompt',
]);

function detectDelimiter(text: string): string {
  const firstLine =
    text
      .split(/\r?\n/)
      .find((line) => line.trim().length > 0) ?? '';

  if (firstLine.includes('\t')) {
    return '\t';
  }

  if (firstLine.includes(';')) {
    return ';';
  }

  return ',';
}

/**
 * Minimal RFC-4180 reader: supports quoted cells, escaped quotes, tabs (Excel
 * paste), semicolons (FR Excel) and newlines inside quotes.
 */
function parseRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += char;
      }

      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === delimiter) {
      row.push(cell);
      cell = '';
    } else if (char === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (char === '\r') {
      if (text[index + 1] !== '\n') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      }
    } else {
      cell += char;
    }
  }

  row.push(cell);
  rows.push(row);

  return rows;
}

function parseCorrectIndex(value: string): 0 | 1 | 2 | null {
  const normalized = value.trim().toUpperCase();

  if (normalized === '1' || normalized === 'A') {
    return 0;
  }

  if (normalized === '2' || normalized === 'B') {
    return 1;
  }

  if (normalized === '3' || normalized === 'C') {
    return 2;
  }

  return null;
}

function isHeaderRow(row: string[]): boolean {
  const first = (row[0] ?? '').trim().toLowerCase();
  return HEADER_CELLS.has(first);
}

/**
 * Parses the 5-column format teachers copy straight out of Excel/CSV:
 * `Câu hỏi | Đáp án A | Đáp án B | Đáp án C | Vị trí đúng (1/2/3)`.
 */
export function parseBulkQuestionText(text: string): ParsedBulkQuestions {
  const delimiter = detectDelimiter(text);
  const rows = parseRows(text, delimiter);
  const questions: QuestionInputDTO[] = [];
  let skipped = 0;
  let headerChecked = false;

  for (const row of rows) {
    const cells = row.map((cell) => cell.trim());

    if (cells.every((cell) => cell.length === 0)) {
      continue;
    }

    if (!headerChecked) {
      headerChecked = true;

      if (isHeaderRow(cells)) {
        continue;
      }
    }

    if (cells.length < 5) {
      skipped += 1;
      continue;
    }

    const promptText = (cells[0] ?? '').trim();
    const optionA = (cells[1] ?? '').trim();
    const optionB = (cells[2] ?? '').trim();
    const optionC = (cells[3] ?? '').trim();
    const correctIndex = parseCorrectIndex(cells[4] ?? '');
    const options: [string, string, string] = [optionA, optionB, optionC];

    if (
      promptText.length === 0 ||
      options.some((option) => option.length === 0) ||
      correctIndex === null
    ) {
      skipped += 1;
      continue;
    }

    // Optional 6th column: "audio"/"nghe"/"1"/"x" turns on Blind Audio.
    const audioFlag = (cells[5] ?? '').toLowerCase();
    const isAudioOnly = ['audio', 'nghe', '1', 'x', 'true', 'yes'].includes(
      audioFlag,
    );

    questions.push(
      isAudioOnly
        ? { promptText, options, correctIndex, isAudioOnly }
        : { promptText, options, correctIndex },
    );
  }

  return { questions, skipped };
}
