import { matrixToParsedSheet } from './xlsxParse.js';

const SPREADSHEET_ID_RE = /^[a-zA-Z0-9-_]{15,80}$/;

/**
 * Extracts a Google Sheets spreadsheet ID from a full URL or raw ID.
 */
export function extractSpreadsheetId(input) {
  const trimmed = String(input || '').trim();
  if (!trimmed) return '';
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]{15,80})/);
  if (urlMatch) return urlMatch[1];
  if (SPREADSHEET_ID_RE.test(trimmed)) return trimmed;
  return '';
}

/**
 * Lists spreadsheet title and worksheet tab names using an authenticated Google Sheets OAuth token.
 */
export async function fetchGoogleSheetTabs(spreadsheetId, accessToken) {
  if (!SPREADSHEET_ID_RE.test(spreadsheetId)) {
    throw new Error('Enter a valid Google Sheets URL or spreadsheet ID.');
  }
  if (!accessToken) {
    throw new Error('Sign in with Google to access this spreadsheet.');
  }
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=properties.title,sheets.properties.title`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    const err = new Error(errBody?.error?.message || `Google Sheets returned HTTP ${res.status}.`);
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  const title = data?.properties?.title || 'Google Sheet';
  const tabs = Array.isArray(data?.sheets)
    ? data.sheets.map((s) => s?.properties?.title).filter(Boolean)
    : [];
  if (tabs.length === 0) {
    throw new Error('No tabs found in this Google Sheet.');
  }
  return { title, tabs };
}

/**
 * Reads values from a single worksheet tab and returns the parsed header/row shape used by BulkImportModal.
 */
export async function fetchGoogleSheetValues(spreadsheetId, sheetTitle, accessToken) {
  if (!SPREADSHEET_ID_RE.test(spreadsheetId)) {
    throw new Error('Enter a valid Google Sheets URL or spreadsheet ID.');
  }
  if (!accessToken) {
    throw new Error('Sign in with Google to access this spreadsheet.');
  }
  const escapedTitle = String(sheetTitle || 'Sheet1').replace(/'/g, "''");
  const range = encodeURIComponent(`'${escapedTitle}'`);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    const err = new Error(errBody?.error?.message || `Google Sheets returned HTTP ${res.status}.`);
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  const values = Array.isArray(data?.values) ? data.values : [];
  if (values.length < 2) {
    throw new Error(`Tab "${sheetTitle}" has fewer than 2 non-empty rows (header + data required).`);
  }
  return matrixToParsedSheet(values);
}
