/**
 * Zero-dependency RFC-4180 CSV / TSV parser.
 * Auto-detects tab delimiter for direct Excel / Google Sheets copy-paste.
 */

export function detectDelimiter(text) {
  const sample = String(text || '')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .slice(0, 5)
    .join('\n');
  let tabs = 0;
  let commas = 0;
  let inQuotes = false;
  for (let i = 0; i < sample.length; i += 1) {
    const ch = sample[i];
    if (ch === '"') {
      if (inQuotes && sample[i + 1] === '"') {
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes) {
      if (ch === '\t') tabs += 1;
      else if (ch === ',') commas += 1;
    }
  }
  return tabs > commas ? '\t' : ',';
}

export function parseDelimitedText(rawText, forcedDelimiter = '') {
  const text = String(rawText || '').replace(/^\uFEFF/, '');
  if (!text.trim()) {
    return { headers: [], rows: [], delimiter: ',' };
  }

  const delimiter = forcedDelimiter || detectDelimiter(text);
  const matrix = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1;
      row.push(cell.trim());
      matrix.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell.trim());
      matrix.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    matrix.push(row);
  }

  const nonEmpty = matrix.filter((r) => r.some((v) => String(v || '').trim() !== ''));
  if (nonEmpty.length === 0) {
    return { headers: [], rows: [], delimiter };
  }

  const rawHeaders = nonEmpty[0];
  const seen = new Map();
  const headers = rawHeaders.map((h, idx) => {
    const base = String(h || '').trim() || `Column ${idx + 1}`;
    const count = seen.get(base.toLowerCase()) || 0;
    seen.set(base.toLowerCase(), count + 1);
    return count > 0 ? `${base} (${count + 1})` : base;
  });

  const rows = nonEmpty.slice(1).map((cells, idx) => ({
    _rowNumber: idx + 2,
    cells,
  }));

  return { headers, rows, delimiter };
}

export function applyColumnMapping(parsedRows, headers, mapping) {
  return parsedRows.map((row) => {
    const out = { _rowNumber: row._rowNumber };
    Object.entries(mapping || {}).forEach(([fieldKey, headerName]) => {
      if (!headerName) return;
      const colIdx = headers.indexOf(headerName);
      if (colIdx >= 0) {
        out[fieldKey] = row.cells[colIdx] ?? '';
      }
    });
    return out;
  });
}
