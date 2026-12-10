import type { PodiumEntry } from '@langrush/shared';

function escapeCell(value: string | number): string {
  const text = String(value);

  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

/**
 * Builds a UTF-8 BOM CSV scoreboard so Excel on Vietnamese Windows keeps the
 * diacritics intact. Accuracy is measured against the whole question set.
 */
export function buildScoreboardCsv(
  entries: PodiumEntry[],
  totalQuestions: number,
): string {
  const total =
    totalQuestions > 0
      ? totalQuestions
      : entries.reduce(
          (largest, entry) => Math.max(largest, entry.correct + entry.wrong),
          0,
        );

  const header = [
    'Hạng',
    'Tên học sinh',
    'Tổng điểm',
    'Số câu đúng',
    'Tổng số câu',
    'Tỷ lệ chính xác (%)',
  ];

  const lines = [header.map(escapeCell).join(',')];

  for (const entry of [...entries].sort((a, b) => a.rank - b.rank)) {
    const accuracy =
      total > 0 ? Math.round((entry.correct / total) * 100) : 0;

    lines.push(
      [
        entry.rank,
        entry.nickname,
        entry.score,
        entry.correct,
        total,
        accuracy,
      ]
        .map(escapeCell)
        .join(','),
    );
  }

  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export function downloadScoreboardCsv(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
