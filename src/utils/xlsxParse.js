/**
 * Pure-JS zero-dependency .xlsx workbook reader using the browser's built-in
 * DecompressionStream('deflate-raw') and DOMParser APIs.
 * Supports multi-sheet workbooks, shared strings, inline strings, numeric/boolean cells,
 * and sparse cell coordinates (e.g. A1, C2, AA5).
 */

const EOCD_SIG = 0x06054b50;
const CD_SIG = 0x02014b50;
const LFH_SIG = 0x04034b50;

function readUint16(view, offset) {
  return view.getUint16(offset, true);
}

function readUint32(view, offset) {
  return view.getUint32(offset, true);
}

function decodeUtf8(bytes) {
  return new TextDecoder('utf-8').decode(bytes);
}

async function inflateRawBytes(compressedBytes) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('This browser cannot unpack .xlsx files directly. Please export as CSV or copy-paste from Excel.');
  }
  const stream = new DecompressionStream('deflate-raw');
  const writer = stream.writable.getWriter();
  const writePromise = writer.write(compressedBytes).then(() => writer.close());
  const readPromise = new Response(stream.readable).arrayBuffer();
  const [, buf] = await Promise.all([writePromise, readPromise]);
  if (buf.byteLength > 25 * 1024 * 1024) {
    throw new Error('Workbook XML exceeds the 25 MB safety limit. Split it into smaller files.');
  }
  return new Uint8Array(buf);
}

function parseZipDirectory(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(arrayBuffer);

  // Locate End of Central Directory record (up to 65 KB from end)
  const searchStart = Math.max(0, bytes.length - 65557);
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= searchStart; i -= 1) {
    if (readUint32(view, i) === EOCD_SIG) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('File is not a valid .xlsx workbook.');
  }

  const totalEntries = readUint16(view, eocdOffset + 10);
  const cdOffset = readUint32(view, eocdOffset + 16);
  const entries = new Map();
  let ptr = cdOffset;

  for (let i = 0; i < totalEntries && ptr + 46 <= bytes.length; i += 1) {
    if (readUint32(view, ptr) !== CD_SIG) break;
    const method = readUint16(view, ptr + 10);
    const compressedSize = readUint32(view, ptr + 20);
    const fileNameLen = readUint16(view, ptr + 28);
    const extraLen = readUint16(view, ptr + 30);
    const commentLen = readUint16(view, ptr + 32);
    const localHeaderOffset = readUint32(view, ptr + 42);
    const nameBytes = bytes.subarray(ptr + 46, ptr + 46 + fileNameLen);
    const name = decodeUtf8(nameBytes).replace(/^\/+/, '');
    entries.set(name, { method, compressedSize, localHeaderOffset });
    ptr += 46 + fileNameLen + extraLen + commentLen;
  }

  async function readEntryText(entryPath) {
    const normalized = String(entryPath || '').replace(/^\/+/, '');
    const entry = entries.get(normalized);
    if (!entry) return null;
    if (entry.localHeaderOffset + 30 > bytes.length) return null;
    if (readUint32(view, entry.localHeaderOffset) !== LFH_SIG) {
      throw new Error('Corrupted .xlsx entry header.');
    }
    const localNameLen = readUint16(view, entry.localHeaderOffset + 26);
    const localExtraLen = readUint16(view, entry.localHeaderOffset + 28);
    const dataStart = entry.localHeaderOffset + 30 + localNameLen + localExtraLen;
    if (dataStart + entry.compressedSize > bytes.length) {
      throw new Error('Truncated entry inside .xlsx workbook.');
    }
    const slice = bytes.subarray(dataStart, dataStart + entry.compressedSize);

    let outputBytes;
    if (entry.method === 0) {
      outputBytes = slice;
    } else if (entry.method === 8) {
      outputBytes = await inflateRawBytes(slice);
    } else {
      throw new Error(`Unsupported .xlsx compression method (${entry.method}). Export as CSV instead.`);
    }
    return decodeUtf8(outputBytes);
  }

  return { entries, readEntryText };
}

function parseXmlDoc(xmlText) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length > 0) {
    throw new Error('Invalid XML inside .xlsx workbook.');
  }
  return doc;
}

function getElementsByLocalName(parent, localName) {
  const result = [];
  const all = parent.getElementsByTagName('*');
  for (let i = 0; i < all.length; i += 1) {
    const el = all[i];
    if (el.localName === localName) result.push(el);
  }
  return result;
}

function columnLettersToIndex(ref) {
  const match = String(ref || '').match(/^([A-Za-z]+)/);
  if (!match) return -1;
  const letters = match[1].toUpperCase();
  let col = 0;
  for (let i = 0; i < letters.length; i += 1) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return col - 1;
}

function parseSharedStrings(xmlText) {
  if (!xmlText) return [];
  const doc = parseXmlDoc(xmlText);
  const items = getElementsByLocalName(doc, 'si');
  return items.map((si) =>
    getElementsByLocalName(si, 't')
      .map((t) => t.textContent || '')
      .join('')
  );
}

function resolveWorksheetTargets(workbookXml, relsXml) {
  const wbDoc = parseXmlDoc(workbookXml);
  const relMap = new Map();
  if (relsXml) {
    const relDoc = parseXmlDoc(relsXml);
    for (const rel of getElementsByLocalName(relDoc, 'Relationship')) {
      const id = rel.getAttribute('Id');
      const target = rel.getAttribute('Target') || '';
      if (id && target) {
        const clean = target.startsWith('/')
          ? target.slice(1)
          : target.startsWith('xl/')
            ? target
            : `xl/${target.replace(/^\.\//, '')}`;
        relMap.set(id, clean);
      }
    }
  }

  const sheets = [];
  getElementsByLocalName(wbDoc, 'sheet').forEach((sheetEl, idx) => {
    const name = sheetEl.getAttribute('name') || `Sheet${idx + 1}`;
    const rid =
      sheetEl.getAttribute('r:id') ||
      sheetEl.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') ||
      '';
    const target = relMap.get(rid) || `xl/worksheets/sheet${idx + 1}.xml`;
    sheets.push({ name, target });
  });
  return sheets;
}

function parseSheetXmlToMatrix(xmlText, sharedStrings) {
  const doc = parseXmlDoc(xmlText);
  const rowNodes = getElementsByLocalName(doc, 'row');
  const matrix = [];

  for (const rowNode of rowNodes) {
    const cells = [];
    const cNodes = getElementsByLocalName(rowNode, 'c');
    let nextCol = 0;
    for (const c of cNodes) {
      const ref = c.getAttribute('r') || '';
      const explicitIdx = columnLettersToIndex(ref);
      const colIdx = explicitIdx >= 0 ? explicitIdx : nextCol;
      nextCol = colIdx + 1;

      const type = c.getAttribute('t') || '';
      let value = '';
      if (type === 's') {
        const vNode = getElementsByLocalName(c, 'v')[0];
        const sIdx = vNode ? Number(vNode.textContent) : -1;
        value = Number.isInteger(sIdx) && sIdx >= 0 ? sharedStrings[sIdx] ?? '' : '';
      } else if (type === 'inlineStr') {
        value = getElementsByLocalName(c, 't')
          .map((t) => t.textContent || '')
          .join('');
      } else if (type === 'b') {
        const vNode = getElementsByLocalName(c, 'v')[0];
        value = vNode?.textContent === '1' ? 'TRUE' : 'FALSE';
      } else {
        const vNode = getElementsByLocalName(c, 'v')[0];
        value = vNode?.textContent ?? '';
      }
      cells[colIdx] = String(value ?? '').trim();
    }

    for (let i = 0; i < cells.length; i += 1) {
      if (cells[i] === undefined) cells[i] = '';
    }
    if (cells.some((v) => v !== '')) {
      matrix.push(cells);
    }
  }
  return matrix;
}

export function matrixToParsedSheet(matrix) {
  if (!Array.isArray(matrix) || matrix.length === 0) {
    return { headers: [], rows: [], delimiter: ',' };
  }
  const rawHeaders = matrix[0] || [];
  const headers = rawHeaders.map((h, i) => String(h ?? '').trim() || `Column ${i + 1}`);
  const rows = matrix
    .slice(1)
    .map((cells, idx) => ({
      rowNumber: idx + 2,
      cells: headers.map((_, colIdx) => String(cells?.[colIdx] ?? '').trim()),
    }))
    .filter((r) => r.cells.some((v) => v !== ''));
  return { headers, rows, delimiter: ',' };
}

/**
 * Parses an ArrayBuffer from a .xlsx file and returns its sheet names plus a reader function.
 */
export async function loadXlsxWorkbook(arrayBuffer) {
  const zip = parseZipDirectory(arrayBuffer);
  const workbookXml = await zip.readEntryText('xl/workbook.xml');
  if (!workbookXml) {
    throw new Error('Could not find worksheet metadata inside this .xlsx file.');
  }
  const relsXml = await zip.readEntryText('xl/_rels/workbook.xml.rels');
  const sharedStringsXml = await zip.readEntryText('xl/sharedStrings.xml');
  const sharedStrings = parseSharedStrings(sharedStringsXml);
  const sheets = resolveWorksheetTargets(workbookXml, relsXml);

  if (sheets.length === 0) {
    throw new Error('No worksheets found inside this .xlsx file.');
  }

  return {
    sheetNames: sheets.map((s) => s.name),
    async readSheet(sheetName) {
      const target = sheets.find((s) => s.name === sheetName) || sheets[0];
      const sheetXml = await zip.readEntryText(target.target);
      if (!sheetXml) {
        throw new Error(`Worksheet "${target.name}" could not be read.`);
      }
      const matrix = parseSheetXmlToMatrix(sheetXml, sharedStrings);
      return matrixToParsedSheet(matrix);
    },
  };
}
