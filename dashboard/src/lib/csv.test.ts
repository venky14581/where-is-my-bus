import { describe, expect, test } from 'vitest';

import { csvCell, csvFileName, toCsv } from './csv';

describe('csvCell', () => {
  test('leaves plain text and numbers alone', () => {
    expect(csvCell('Ukkadam')).toBe('Ukkadam');
    expect(csvCell(42)).toBe('42');
    expect(csvCell(-3)).toBe('-3');
    expect(csvCell(0.5)).toBe('0.5');
  });

  test('empty cells for missing values', () => {
    expect(csvCell(null)).toBe('');
    expect(csvCell(undefined)).toBe('');
    expect(csvCell(Number.NaN)).toBe('');
  });

  test('quotes commas, quotes and line breaks', () => {
    expect(csvCell('Gandhipuram, Town')).toBe('"Gandhipuram, Town"');
    expect(csvCell('the "new" stop')).toBe('"the ""new"" stop"');
    expect(csvCell('two\nlines')).toBe('"two\nlines"');
  });

  test('stops text from running as a spreadsheet formula', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell('+91 98765')).toBe("'+91 98765");
    expect(csvCell('-5 min')).toBe("'-5 min");
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)");
  });
});

test('toCsv joins rows with CRLF and ends with one', () => {
  expect(toCsv([['Route', 'Trips'], ['R1, North', 3], ['R2', null]])).toBe('Route,Trips\r\n"R1, North",3\r\nR2,\r\n');
});

test('csvFileName makes a safe lower-case name', () => {
  expect(csvFileName('Punctuality', '2026-11-18', 'to', '2026-12-01')).toBe('punctuality-2026-11-18-to-2026-12-01.csv');
  expect(csvFileName('Guest bookings!')).toBe('guest-bookings.csv');
  expect(csvFileName('***')).toBe('export.csv');
});
