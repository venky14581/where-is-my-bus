/** A table cell for a CSV export. null and undefined become empty cells. */
export type CsvCell = string | number | null | undefined;

/**
 * One CSV cell, quoted when it needs to be. A text cell starting with =, +,
 * - or @ would run as a formula when the file is opened in Excel or Sheets,
 * so it is prefixed with an apostrophe. Numbers are left alone, so negative
 * minutes stay numbers.
 */
export function csvCell(value: CsvCell): string {
  if (value === null || value === undefined) return '';
  let text = typeof value === 'number' ? (Number.isFinite(value) ? String(value) : '') : value;
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Rows (the first one the header) as CSV text, CRLF line endings as RFC 4180 has them. */
export function toCsv(rows: readonly (readonly CsvCell[])[]): string {
  return rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/** A file name safe on every system: "Punctuality 2026-11-18" → "punctuality-2026-11-18.csv". */
export function csvFileName(...parts: string[]): string {
  const base = parts.join('-').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `${base || 'export'}.csv`;
}

/**
 * Saves the rows as a CSV file in the browser's downloads. Starts with a
 * byte-order mark so Excel reads ₹ and Tamil stop names as UTF-8.
 */
export function downloadCsv(fileName: string, rows: readonly (readonly CsvCell[])[]): void {
  const blob = new Blob(['﻿', toCsv(rows)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
