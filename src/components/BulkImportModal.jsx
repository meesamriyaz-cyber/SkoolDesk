import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useCampus } from '../context/CampusContext';
import { downloadSafeCsv } from '../utils/csv';
import { applyColumnMapping, parseDelimitedText } from '../utils/csvParse';
import {
  clearGoogleSheetsToken,
  getGoogleSheetsAccessToken,
  getGoogleSheetsUser,
  signInForGoogleSheets,
} from '../utils/googleSheetsAuth';
import {
  extractSpreadsheetId,
  fetchGoogleSheetTabs,
  fetchGoogleSheetValues,
} from '../utils/googleSheetsRead';
import { autoMapHeaders, CORE_IMPORT_KEYS, IMPORT_SCHEMAS } from '../utils/importSchemas';
import { loadXlsxWorkbook } from '../utils/xlsxParse';

const CHUNK_SIZE = 150;

const ACTION_BADGE = {
  create: 'bg-success-container text-on-success-container',
  update: 'bg-sky-100 text-sky-900 dark:bg-sky-900/50 dark:text-sky-100',
  skip: 'bg-light-surface-container-high text-light-on-surface-variant dark:bg-dark-surface-container-highest dark:text-dark-on-surface-variant',
  error: 'bg-light-error-container text-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container',
};

const ACTION_LABEL = {
  create: 'Create',
  update: 'Update',
  skip: 'Skip',
  error: 'Error',
};

export function BulkImportModal({
  open,
  onClose,
  initialEntity = 'students',
  entityKeys = CORE_IMPORT_KEYS,
  onComplete,
}) {
  const { role, activeSchool, apiRequest, refreshWorkspace, showToast } = useCampus();
  const fileInputRef = useRef(null);

  const allowedEntities = useMemo(
    () =>
      entityKeys
        .map((key) => IMPORT_SCHEMAS[key])
        .filter((schema) => schema && schema.allowedRoles.includes(role)),
    [entityKeys, role]
  );

  const [entityKey, setEntityKey] = useState(initialEntity);
  const [step, setStep] = useState('upload'); // 'upload' | 'map' | 'preview' | 'done'
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState('');
  const [parsed, setParsed] = useState({ headers: [], rows: [], delimiter: ',' });
  const [mapping, setMapping] = useState({});
  const [duplicateMode, setDuplicateMode] = useState('skip');
  const [previewData, setPreviewData] = useState(null);
  const [commitResult, setCommitResult] = useState(null);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [xlsxWorkbook, setXlsxWorkbook] = useState(null);
  const [selectedXlsxSheet, setSelectedXlsxSheet] = useState('');
  const [gsUrl, setGsUrl] = useState('');
  const [gsSheetId, setGsSheetId] = useState('');
  const [gsTitle, setGsTitle] = useState('');
  const [gsTabs, setGsTabs] = useState([]);
  const [gsSelectedTab, setGsSelectedTab] = useState('');
  const [gsLoading, setGsLoading] = useState(false);
  const [gsAccountEmail, setGsAccountEmail] = useState('');

  useEffect(() => {
    if (!open) return;
    const validInitial = allowedEntities.find((s) => s.key === initialEntity)
      ? initialEntity
      : allowedEntities[0]?.key || 'students';
    setEntityKey(validInitial);
    setStep('upload');
    setRawText('');
    setFileName('');
    setParsed({ headers: [], rows: [], delimiter: ',' });
    setMapping({});
    setDuplicateMode('skip');
    setPreviewData(null);
    setCommitResult(null);
    setProgress({ done: 0, total: 0 });
    setErrorMsg('');
    setXlsxWorkbook(null);
    setSelectedXlsxSheet('');
    setGsUrl('');
    setGsSheetId('');
    setGsTitle('');
    setGsTabs([]);
    setGsSelectedTab('');
    setGsLoading(false);
    setGsAccountEmail(getGoogleSheetsUser()?.email || '');
  }, [open, initialEntity, allowedEntities]);

  const schema = IMPORT_SCHEMAS[entityKey] || allowedEntities[0];

  if (!open || !schema || allowedEntities.length === 0) return null;

  const resetForEntity = (nextKey) => {
    setEntityKey(nextKey);
    setStep('upload');
    setRawText('');
    setFileName('');
    setParsed({ headers: [], rows: [], delimiter: ',' });
    setMapping({});
    setPreviewData(null);
    setCommitResult(null);
    setErrorMsg('');
    setXlsxWorkbook(null);
    setSelectedXlsxSheet('');
    setGsTabs([]);
    setGsTitle('');
    setGsSelectedTab('');
    setGsSheetId('');
  };

  const handleDownloadTemplate = () => {
    const headers = schema.fields.map((f) => f.label);
    downloadSafeCsv(schema.templateFileName, headers, schema.sampleRows);
    showToast(`Downloaded ${schema.shortLabel} CSV template.`);
  };

  const advanceWithParsedSheet = (result, label = '') => {
    setErrorMsg('');
    if (!result || result.headers.length === 0 || result.rows.length === 0) {
      setErrorMsg('No data rows found. Make sure the first row has column headers and at least one record below it.');
      return;
    }
    setParsed(result);
    setFileName(label);
    setMapping(autoMapHeaders(schema, result.headers));
    setPreviewData(null);
    setStep('map');
  };

  const parseAndAdvance = (text, label = '') => {
    advanceWithParsedSheet(parseDelimitedText(text), label);
  };

  const handleLoadXlsxSheet = async (wb, sheetName, sourceFileName) => {
    setErrorMsg('');
    setBusy(true);
    try {
      const result = await wb.readSheet(sheetName);
      advanceWithParsedSheet(result, `${sourceFileName} · ${sheetName}`);
    } catch (err) {
      setErrorMsg(err?.message || 'Could not read that worksheet. Try exporting it as CSV.');
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('File is larger than 5 MB. Split it into smaller files and try again.');
      return;
    }
    const lowerName = String(file.name || '').toLowerCase();
    setErrorMsg('');
    setXlsxWorkbook(null);
    setSelectedXlsxSheet('');
    try {
      if (lowerName.endsWith('.xls')) {
        setErrorMsg(
          'Legacy binary .xls files are not supported directly. In Excel, choose File → Save As → Excel Workbook (.xlsx) or CSV.'
        );
        return;
      }
      if (lowerName.endsWith('.xlsx')) {
        const buffer = await file.arrayBuffer();
        const wb = await loadXlsxWorkbook(buffer);
        if (wb.sheetNames.length === 1) {
          await handleLoadXlsxSheet(wb, wb.sheetNames[0], file.name);
        } else {
          setXlsxWorkbook({ ...wb, fileName: file.name });
          setSelectedXlsxSheet(wb.sheetNames[0]);
        }
        return;
      }
      const content = await file.text();
      setRawText(content);
      parseAndAdvance(content, file.name);
    } catch (err) {
      setErrorMsg(
        err?.message || 'Could not read that file. Please export it as .xlsx or UTF-8 CSV and try again.'
      );
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const acquireSheetsToken = async (forceRefresh = false) => {
    if (!forceRefresh) {
      const existing = getGoogleSheetsAccessToken();
      if (existing) return existing;
    }
    clearGoogleSheetsToken();
    const { user, accessToken } = await signInForGoogleSheets();
    setGsAccountEmail(user?.email || '');
    return accessToken;
  };

  const handleLoadGoogleSheetTabs = async () => {
    setErrorMsg('');
    const id = extractSpreadsheetId(gsUrl);
    if (!id) {
      setErrorMsg('Paste a valid Google Sheets URL (docs.google.com/spreadsheets/d/...) or spreadsheet ID.');
      return;
    }
    setGsLoading(true);
    setGsTabs([]);
    setGsTitle('');
    setGsSelectedTab('');
    try {
      let token = await acquireSheetsToken(false);
      let meta;
      try {
        meta = await fetchGoogleSheetTabs(id, token);
      } catch (err) {
        if (err?.status === 401) {
          token = await acquireSheetsToken(true);
          meta = await fetchGoogleSheetTabs(id, token);
        } else {
          throw err;
        }
      }
      setGsSheetId(id);
      setGsTitle(meta.title);
      setGsTabs(meta.tabs);
      setGsSelectedTab(meta.tabs[0] || '');
    } catch (err) {
      const hint =
        err?.status === 403
          ? ' Make sure the signed-in Google account has view access to this sheet.'
          : err?.status === 401
            ? ' Google session expired — please click Connect & load tabs again.'
            : '';
      setErrorMsg(`${err?.message || 'Could not load Google Sheet tabs.'}${hint}`);
    } finally {
      setGsLoading(false);
    }
  };

  const handlePullGoogleSheetTab = async () => {
    if (!gsSheetId || !gsSelectedTab) return;
    setErrorMsg('');
    setGsLoading(true);
    try {
      let token = await acquireSheetsToken(false);
      let result;
      try {
        result = await fetchGoogleSheetValues(gsSheetId, gsSelectedTab, token);
      } catch (err) {
        if (err?.status === 401) {
          token = await acquireSheetsToken(true);
          result = await fetchGoogleSheetValues(gsSheetId, gsSelectedTab, token);
        } else {
          throw err;
        }
      }
      advanceWithParsedSheet(result, `${gsTitle || 'Google Sheet'} · ${gsSelectedTab}`);
    } catch (err) {
      const hint =
        err?.status === 403
          ? ' Check that your Google account can view this spreadsheet.'
          : '';
      setErrorMsg(`${err?.message || 'Could not pull rows from Google Sheets.'}${hint}`);
    } finally {
      setGsLoading(false);
    }
  };

  const missingRequiredFields = schema.fields.filter(
    (f) => f.required && !mapping[f.key]
  );

  const runPreview = async (modeOverride) => {
    const effectiveMode = modeOverride || duplicateMode;
    setErrorMsg('');
    if (missingRequiredFields.length > 0) {
      setErrorMsg(
        `Please map required column(s): ${missingRequiredFields.map((f) => f.label).join(', ')}.`
      );
      return;
    }
    const mappedRows = applyColumnMapping(parsed.rows, parsed.headers, mapping);
    setBusy(true);
    try {
      const aggSummary = { total: 0, toCreate: 0, toUpdate: 0, toSkip: 0, errors: 0 };
      const allResults = [];
      let lastLimit = null;

      const basePath = schema.apiBasePath || `/api/import/${schema.key}`;
      for (let i = 0; i < mappedRows.length; i += CHUNK_SIZE) {
        const chunk = mappedRows.slice(i, i + CHUNK_SIZE);
        const res = await apiRequest(`${basePath}/preview`, {
          method: 'POST',
          body: JSON.stringify({ rows: chunk, duplicateMode: effectiveMode }),
        });
        aggSummary.total += res.summary?.total || 0;
        aggSummary.toCreate += res.summary?.toCreate || 0;
        aggSummary.toUpdate += res.summary?.toUpdate || 0;
        aggSummary.toSkip += res.summary?.toSkip || 0;
        aggSummary.errors += res.summary?.errors || 0;
        if (Array.isArray(res.results)) allResults.push(...res.results);
        if (res.limitInfo) lastLimit = res.limitInfo;
      }

      setPreviewData({ summary: aggSummary, results: allResults, limitInfo: lastLimit });
      setStep('preview');
    } catch (err) {
      setErrorMsg(err?.message || 'Preview failed. Please check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleCommit = async () => {
    setErrorMsg('');
    const mappedRows = applyColumnMapping(parsed.rows, parsed.headers, mapping);
    setBusy(true);
    setProgress({ done: 0, total: mappedRows.length });

    try {
      const aggSummary = {
        total: 0,
        createdCount: 0,
        updatedCount: 0,
        skippedCount: 0,
        failedCount: 0,
      };
      const allResults = [];

      const basePath = schema.apiBasePath || `/api/import/${schema.key}`;
      for (let i = 0; i < mappedRows.length; i += CHUNK_SIZE) {
        const chunk = mappedRows.slice(i, i + CHUNK_SIZE);
        const res = await apiRequest(`${basePath}/commit`, {
          method: 'POST',
          body: JSON.stringify({ rows: chunk, duplicateMode }),
        });
        aggSummary.total += res.summary?.total || 0;
        aggSummary.createdCount += res.summary?.createdCount || 0;
        aggSummary.updatedCount += res.summary?.updatedCount || 0;
        aggSummary.skippedCount += res.summary?.skippedCount || 0;
        aggSummary.failedCount += res.summary?.failedCount || 0;
        if (Array.isArray(res.results)) allResults.push(...res.results);
        setProgress({ done: Math.min(i + chunk.length, mappedRows.length), total: mappedRows.length });
      }

      setCommitResult({ summary: aggSummary, results: allResults });
      setStep('done');
      if (typeof onComplete === 'function') {
        await onComplete(aggSummary, schema.key);
      } else {
        await refreshWorkspace({ silent: true });
      }
      showToast(
        `Imported ${schema.shortLabel}: ${aggSummary.createdCount} created, ${aggSummary.updatedCount} updated.`
      );
    } catch (err) {
      setErrorMsg(err?.message || 'Import interrupted. Please review already-imported rows before retrying.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadReport = () => {
    const items = commitResult?.results || previewData?.results || [];
    const flagged = items.filter((r) => r.action === 'error' || r.action === 'skip');
    const source = flagged.length > 0 ? flagged : items;
    downloadSafeCsv(
      `${activeSchool?.id || 'school'}-${schema.key}-import-report.csv`,
      ['Row', 'Status', 'Record', 'Message'],
      source.map((r) => [r.rowNumber, ACTION_LABEL[r.action] || r.action, r.label, r.message])
    );
  };

  const actionableCount =
    (previewData?.summary?.toCreate || 0) + (previewData?.summary?.toUpdate || 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-gutter-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-import-title"
    >
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-xl overflow-hidden">
        {/* Header */}
        <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant flex items-start justify-between gap-gutter-md">
          <div>
            <span className="font-mono text-mono-sm text-light-on-surface-variant">
              ONBOARDING IMPORT · {activeSchool?.shortName?.toUpperCase() || 'SCHOOL'}
            </span>
            <h2
              id="bulk-import-title"
              className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface mt-0.5"
            >
              Bulk Data Import
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import wizard"
            className="w-8 h-8 rounded-full flex items-center justify-center border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {/* Entity tabs */}
        <div className="px-gutter-lg pt-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-gutter-xs overflow-x-auto">
          {allowedEntities.map((item) => {
            const active = item.key === schema.key;
            return (
              <button
                key={item.key}
                type="button"
                disabled={busy}
                onClick={() => resetForEntity(item.key)}
                className={`inline-flex items-center gap-1.5 px-gutter-md py-gutter-sm font-body text-label-md border-b-2 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                  active
                    ? 'border-light-primary text-light-primary dark:border-dark-primary dark:text-dark-primary'
                    : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                  {item.icon}
                </span>
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Step indicator */}
        <div className="px-gutter-lg py-gutter-xs bg-light-surface-container-low dark:bg-dark-surface-container-high border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-gutter-md text-body-sm font-mono overflow-x-auto">
          {[
            { id: 'upload', label: '1. Load File / Sheet' },
            { id: 'map', label: '2. Map Columns' },
            { id: 'preview', label: '3. Dry-Run Preview' },
            { id: 'done', label: '4. Complete' },
          ].map((s) => (
            <span
              key={s.id}
              className={
                step === s.id
                  ? 'text-light-primary dark:text-dark-primary font-semibold whitespace-nowrap'
                  : 'text-light-on-surface-variant whitespace-nowrap'
              }
            >
              {s.label}
            </span>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-gutter-lg py-gutter-lg flex flex-col gap-gutter-md">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-light-error/40 bg-light-error-container/50 dark:bg-dark-error-container/30 px-gutter-md py-gutter-sm font-body text-body-sm text-light-error dark:text-dark-error"
            >
              {errorMsg}
            </div>
          )}

          {step === 'upload' && (
            <div className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-start justify-between gap-gutter-md">
                <p className="font-body text-body-md text-light-on-surface-variant max-w-2xl">
                  {schema.description}
                </p>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded-full border border-light-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container font-body text-label-md text-light-on-surface dark:text-dark-on-surface hover:border-light-primary cursor-pointer shrink-0"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    download
                  </span>
                  <span>Download CSV template</span>
                </button>
              </div>

              <div className="rounded-xl border border-dashed border-light-outline dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container-high p-gutter-lg flex flex-col items-center justify-center text-center gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-[32px] text-light-primary dark:text-dark-primary"
                  aria-hidden="true"
                >
                  upload_file
                </span>
                <p className="font-body text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Upload Excel (.xlsx) or CSV
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Supports multi-sheet Excel workbooks (.xlsx) and UTF-8 CSV/TSV files. Max 5 MB.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.csv,.tsv,text/csv,text/tab-separated-values,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-1 px-gutter-lg py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-body text-label-md cursor-pointer disabled:opacity-50"
                >
                  Choose Excel or CSV file
                </button>
                {xlsxWorkbook && xlsxWorkbook.sheetNames.length > 1 && (
                  <div className="mt-gutter-sm w-full max-w-md rounded-lg border border-light-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container p-gutter-sm flex flex-col gap-gutter-xs text-left">
                    <span className="font-body text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Select worksheet tab from <span className="font-mono">{xlsxWorkbook.fileName}</span>
                    </span>
                    <div className="flex flex-wrap items-center gap-gutter-xs">
                      <select
                        value={selectedXlsxSheet}
                        onChange={(e) => setSelectedXlsxSheet(e.target.value)}
                        className="flex-1 min-w-[160px] rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant px-gutter-sm py-1.5 font-body text-body-sm"
                      >
                        {xlsxWorkbook.sheetNames.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={busy || !selectedXlsxSheet}
                        onClick={() =>
                          handleLoadXlsxSheet(xlsxWorkbook, selectedXlsxSheet, xlsxWorkbook.fileName)
                        }
                        className="px-gutter-md py-1.5 rounded-full bg-light-primary text-light-on-primary font-body text-label-md cursor-pointer disabled:opacity-50"
                      >
                        Load selected sheet
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex flex-col gap-gutter-sm">
                <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="material-symbols-outlined text-[18px] text-light-primary dark:text-dark-primary"
                      aria-hidden="true"
                    >
                      table_view
                    </span>
                    <span className="font-body text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Or pull directly from Google Sheets
                    </span>
                  </div>
                  {gsAccountEmail && (
                    <span className="font-mono text-[11px] text-light-on-surface-variant">
                      Connected: {gsAccountEmail}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-gutter-xs">
                  <input
                    type="text"
                    value={gsUrl}
                    onChange={(e) => setGsUrl(e.target.value)}
                    placeholder="Paste Google Sheets URL or spreadsheet ID..."
                    aria-label="Google Sheets URL or spreadsheet ID"
                    className="flex-1 min-w-[220px] rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-sm py-1.5 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                  />
                  <button
                    type="button"
                    disabled={gsLoading || !gsUrl.trim()}
                    onClick={handleLoadGoogleSheetTabs}
                    className="px-gutter-md py-1.5 rounded-full border border-light-primary text-light-primary dark:border-dark-primary dark:text-dark-primary font-body text-label-md cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {gsLoading && gsTabs.length === 0 ? 'Connecting...' : 'Connect & load tabs'}
                  </button>
                </div>
                {gsTabs.length > 0 && (
                  <div className="flex flex-wrap items-center gap-gutter-xs pt-1 border-t border-light-outline-variant dark:border-dark-outline-variant">
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {gsTitle}:
                    </span>
                    <select
                      value={gsSelectedTab}
                      onChange={(e) => setGsSelectedTab(e.target.value)}
                      aria-label="Select Google Sheet tab"
                      className="flex-1 min-w-[160px] rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant px-gutter-sm py-1.5 font-body text-body-sm"
                    >
                      {gsTabs.map((tab) => (
                        <option key={tab} value={tab}>
                          {tab}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={gsLoading || !gsSelectedTab}
                      onClick={handlePullGoogleSheetTab}
                      className="px-gutter-md py-1.5 rounded-full bg-light-primary text-light-on-primary font-body text-label-md cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      {gsLoading ? 'Pulling...' : 'Pull tab into importer'}
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="bulk-paste-input"
                  className="font-body text-label-md text-light-on-surface dark:text-dark-on-surface"
                >
                  Or paste rows directly from Excel / Google Sheets
                </label>
                <textarea
                  id="bulk-paste-input"
                  rows={6}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder="Include the header row, then copy-paste straight from Excel or Google Sheets..."
                  className="w-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!rawText.trim()}
                    onClick={() => parseAndAdvance(rawText, 'Pasted sheet data')}
                    className="px-gutter-lg py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-body text-label-md cursor-pointer disabled:opacity-50"
                  >
                    Continue to column mapping
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 'map' && (
            <div className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Loaded <strong>{parsed.rows.length}</strong> row(s) from{' '}
                  <span className="font-mono">{fileName || 'input'}</span> ({parsed.delimiter === '\t' ? 'Tab-separated' : 'Structured sheet'}). Confirm how columns map to SkoolDesk fields.
                </p>
                <button
                  type="button"
                  onClick={() => setStep('upload')}
                  className="font-body text-label-md text-light-primary dark:text-dark-primary underline cursor-pointer"
                >
                  Change source
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
                {schema.fields.map((field) => {
                  const selectedHeader = mapping[field.key] || '';
                  const colIdx = selectedHeader ? parsed.headers.indexOf(selectedHeader) : -1;
                  const sampleVal =
                    colIdx >= 0 ? parsed.rows[0]?.cells?.[colIdx] || '(empty)' : '';
                  return (
                    <label
                      key={field.key}
                      className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-high p-gutter-sm flex flex-col gap-1"
                    >
                      <span className="flex items-center justify-between gap-2 font-body text-label-md text-light-on-surface dark:text-dark-on-surface">
                        <span>
                          {field.label}
                          {field.required && <span className="text-light-error ml-0.5">*</span>}
                        </span>
                        {sampleVal && (
                          <span className="font-mono text-[11px] text-light-on-surface-variant truncate max-w-[160px]">
                            e.g. {sampleVal}
                          </span>
                        )}
                      </span>
                      <select
                        value={selectedHeader}
                        onChange={(e) =>
                          setMapping((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-sm py-1.5 font-body text-body-sm"
                      >
                        <option value="">— Ignore / Leave blank —</option>
                        {parsed.headers.map((header) => (
                          <option key={header} value={header}>
                            {header}
                          </option>
                        ))}
                      </select>
                    </label>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                <div className="flex items-center gap-gutter-sm">
                  <span className="font-body text-label-md text-light-on-surface-variant">
                    Duplicates:
                  </span>
                  <select
                    value={duplicateMode}
                    onChange={(e) => setDuplicateMode(e.target.value)}
                    className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-gutter-sm py-1 font-body text-body-sm"
                  >
                    <option value="skip">Skip existing records</option>
                    <option value="update">Update existing records</option>
                  </select>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runPreview()}
                  className="px-gutter-lg py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-body text-label-md cursor-pointer disabled:opacity-50"
                >
                  {busy ? 'Validating...' : 'Run dry-run preview'}
                </button>
              </div>
            </div>
          )}

          {step === 'preview' && previewData && (
            <div className="flex flex-col gap-gutter-md">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter-sm">
                <div className="rounded-lg border border-light-outline-variant bg-success-container/35 p-gutter-sm">
                  <span className="font-mono text-[11px] uppercase text-light-on-surface-variant block">
                    To create
                  </span>
                  <span className="font-headline text-headline-md text-on-success-container tabular-nums">
                    {previewData.summary.toCreate}
                  </span>
                </div>
                <div className="rounded-lg border border-light-outline-variant bg-sky-50 dark:bg-sky-950/30 p-gutter-sm">
                  <span className="font-mono text-[11px] uppercase text-light-on-surface-variant block">
                    To update
                  </span>
                  <span className="font-headline text-headline-md text-sky-900 dark:text-sky-100 tabular-nums">
                    {previewData.summary.toUpdate}
                  </span>
                </div>
                <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-high p-gutter-sm">
                  <span className="font-mono text-[11px] uppercase text-light-on-surface-variant block">
                    Skipped
                  </span>
                  <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {previewData.summary.toSkip}
                  </span>
                </div>
                <div className="rounded-lg border border-light-outline-variant bg-light-error-container/35 p-gutter-sm">
                  <span className="font-mono text-[11px] uppercase text-light-on-surface-variant block">
                    Errors
                  </span>
                  <span className="font-headline text-headline-md text-light-error tabular-nums">
                    {previewData.summary.errors}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-sm font-body text-body-sm">
                  <span className="text-light-on-surface-variant">Duplicate handling:</span>
                  <select
                    value={duplicateMode}
                    disabled={busy}
                    onChange={(e) => {
                      const nextMode = e.target.value;
                      setDuplicateMode(nextMode);
                      runPreview(nextMode);
                    }}
                    className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-gutter-sm py-1 text-body-sm"
                  >
                    <option value="skip">Skip existing records</option>
                    <option value="update">Update existing records</option>
                  </select>
                </div>
                {previewData.limitInfo && (
                  <span className="font-mono text-mono-sm text-light-on-surface-variant">
                    {previewData.limitInfo.label}: {previewData.limitInfo.current} / {previewData.limitInfo.limit}
                  </span>
                )}
              </div>

              <div className="border border-light-outline-variant dark:border-dark-outline-variant rounded-lg overflow-hidden">
                <div className="max-h-72 overflow-y-auto">
                  <table className="w-full text-left font-body text-body-sm">
                    <thead className="bg-light-surface-container-low dark:bg-dark-surface-container-high sticky top-0 border-b border-light-outline-variant">
                      <tr>
                        <th className="px-gutter-sm py-2 font-mono text-[11px] uppercase text-light-on-surface-variant">
                          Row
                        </th>
                        <th className="px-gutter-sm py-2 font-mono text-[11px] uppercase text-light-on-surface-variant">
                          Action
                        </th>
                        <th className="px-gutter-sm py-2 font-mono text-[11px] uppercase text-light-on-surface-variant">
                          Record
                        </th>
                        <th className="px-gutter-sm py-2 font-mono text-[11px] uppercase text-light-on-surface-variant">
                          Details
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                      {previewData.results.slice(0, 200).map((item, idx) => (
                        <tr key={`${item.rowNumber}-${idx}`}>
                          <td className="px-gutter-sm py-1.5 font-mono text-mono-sm tabular-nums text-light-on-surface-variant">
                            {item.rowNumber}
                          </td>
                          <td className="px-gutter-sm py-1.5">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full font-body text-[11px] font-semibold ${ACTION_BADGE[item.action] || ''}`}
                            >
                              {ACTION_LABEL[item.action] || item.action}
                            </span>
                          </td>
                          <td className="px-gutter-sm py-1.5 font-medium text-light-on-surface dark:text-dark-on-surface">
                            {item.label}
                          </td>
                          <td className="px-gutter-sm py-1.5 text-light-on-surface-variant">
                            {item.message}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {previewData.results.length > 200 && (
                  <p className="px-gutter-sm py-1.5 bg-light-surface-container-low text-[11px] font-mono text-light-on-surface-variant border-t border-light-outline-variant">
                    Showing first 200 of {previewData.results.length} rows. All rows will be processed on commit.
                  </p>
                )}
              </div>

              {busy && progress.total > 0 && (
                <p className="font-mono text-mono-sm text-light-primary">
                  Importing {progress.done} / {progress.total} rows...
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-xs">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setStep('map')}
                  className="px-gutter-md py-gutter-xs rounded-full border border-light-outline-variant font-body text-label-md cursor-pointer disabled:opacity-50"
                >
                  Back to mapping
                </button>
                <div className="flex items-center gap-gutter-sm">
                  {previewData.summary.errors > 0 && (
                    <button
                      type="button"
                      onClick={handleDownloadReport}
                      className="px-gutter-md py-gutter-xs rounded-full border border-light-outline-variant font-body text-label-md cursor-pointer"
                    >
                      Download flagged CSV
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy || actionableCount === 0}
                    onClick={handleCommit}
                    className="px-gutter-lg py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-body text-label-md cursor-pointer disabled:opacity-50"
                  >
                    {busy ? 'Importing...' : `Import ${actionableCount} valid row(s)`}
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 'done' && commitResult && (
            <div className="flex flex-col gap-gutter-md">
              <div className="rounded-xl border border-light-outline-variant bg-success-container/30 p-gutter-lg flex items-start gap-gutter-sm">
                <span className="material-symbols-outlined text-[24px] text-on-success-container">
                  task_alt
                </span>
                <div>
                  <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Import complete
                  </h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                    {commitResult.summary.createdCount} created · {commitResult.summary.updatedCount} updated ·{' '}
                    {commitResult.summary.skippedCount} skipped · {commitResult.summary.failedCount} failed. All connected desktop and mobile apps are syncing automatically.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-gutter-sm">
                <button
                  type="button"
                  onClick={handleDownloadReport}
                  className="px-gutter-md py-gutter-xs rounded-full border border-light-outline-variant font-body text-label-md cursor-pointer"
                >
                  Download report CSV
                </button>
                <button
                  type="button"
                  onClick={() => resetForEntity(schema.key)}
                  className="px-gutter-md py-gutter-xs rounded-full border border-light-outline-variant font-body text-label-md cursor-pointer"
                >
                  Import more
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-gutter-lg py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-body text-label-md cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
