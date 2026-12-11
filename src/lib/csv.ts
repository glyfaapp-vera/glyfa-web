// small CSV reader and writer for contact imports and the marketing export

/** rows of cells. handles quotes, "" inside quotes, CRLF, a BOM, and ; or tab separated files */
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^﻿/, '');
  const separator = detectSeparator(source);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;

  for (let index = 0; index < source.length; index++) {
    const char = source[index]!;
    if (quoted) {
      if (char === '"' && source[index + 1] === '"') {
        cell += '"';
        index++;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"' && cell === '') {
      quoted = true;
    } else if (char === separator) {
      row.push(cell);
      cell = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[index + 1] === '\n') index++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += char;
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  // blank lines carry nothing
  return rows.filter((cells) => cells.some((value) => value.trim() !== ''));
}

// the header line decides: whichever of , ; tab appears most outside quotes
function detectSeparator(text: string): string {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  const outsideQuotes = firstLine.replace(/"[^"]*"/g, '');
  const counts = [',', ';', '\t'].map((separator) => [separator, outsideQuotes.split(separator).length - 1] as const);
  const [best] = counts.sort((a, b) => b[1] - a[1]);
  return best && best[1] > 0 ? best[0] : ',';
}

/** one CSV line per row. cells that a spreadsheet would run as a formula are kept as text */
export function toCsv(rows: readonly (readonly string[])[]): string {
  return rows.map((cells) => cells.map(escapeCell).join(',')).join('\r\n') + '\r\n';
}

function escapeCell(value: string): string {
  // =, @, tab and CR start formulas; + and - only when it isn't a phone number or other plain number
  const risky = /^[=@\t\r]/.test(value) || (/^[+-]/.test(value) && !/^[+-][\d\s]+$/.test(value));
  const safe = risky ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** saves the rows as a file. the BOM makes Excel read names with accents correctly */
export function downloadCsv(rows: readonly (readonly string[])[], fileName: string) {
  const url = URL.createObjectURL(new Blob(['﻿', toCsv(rows)], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  // Safari needs the URL a moment longer than the click
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
