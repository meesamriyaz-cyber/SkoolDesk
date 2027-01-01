import { GST_SLABS } from './defaults.js';
import { round2 } from './gstEngine.js';

const MAX_IMPORT_BATCH = 250;
const VALID_ACCOUNT_TYPES = new Set(['Asset', 'Liability', 'Equity', 'Income', 'Expense']);
const ACCOUNT_TYPE_MAP = {
  asset: 'Asset',
  assets: 'Asset',
  liability: 'Liability',
  liabilities: 'Liability',
  equity: 'Equity',
  capital: 'Equity',
  income: 'Income',
  revenue: 'Income',
  expense: 'Expense',
  expenses: 'Expense',
};

export const ACCOUNTING_IMPORT_ENTITIES = new Set(['vendors', 'accounts', 'payroll', 'assets']);

function cleanStr(val, max = 120) {
  return String(val ?? '').trim().slice(0, max);
}

function parseMoney(val, fallback = 0) {
  if (val === undefined || val === null || String(val).trim() === '') return fallback;
  const cleaned = String(val).replace(/[₹,\s]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? round2(n) : NaN;
}

function parseBool(val, fallback = false) {
  if (typeof val === 'boolean') return val;
  const s = String(val ?? '').trim().toLowerCase();
  if (!s) return fallback;
  if (['yes', 'y', 'true', '1', 'applicable', 'active'].includes(s)) return true;
  if (['no', 'n', 'false', '0', 'na', 'n/a', 'none', 'exempt'].includes(s)) return false;
  return fallback;
}

function normalizeDate(val, fallbackIso) {
  const s = String(val ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const [, d, m, y] = dmy;
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  return fallbackIso;
}

function makeResult(rowNumber, action, label, message) {
  return { rowNumber, action, label: cleanStr(label, 80) || `Row ${rowNumber}`, message };
}

function finalizeResult(entity, dryRun, results) {
  const summary = {
    total: results.length,
    toCreate: results.filter((r) => r.action === 'create').length,
    toUpdate: results.filter((r) => r.action === 'update').length,
    toSkip: results.filter((r) => r.action === 'skip').length,
    errors: results.filter((r) => r.action === 'error').length,
    createdCount: dryRun ? 0 : results.filter((r) => r.action === 'create').length,
    updatedCount: dryRun ? 0 : results.filter((r) => r.action === 'update').length,
    skippedCount: dryRun ? 0 : results.filter((r) => r.action === 'skip').length,
    failedCount: dryRun ? 0 : results.filter((r) => r.action === 'error').length,
  };
  return { entity, dryRun, summary, results };
}

/**
 * Pure bulk import processor for Accounting ledger (mutates ledger in memory only when dryRun=false).
 */
export function applyAccountingBulkImport(ledger, schoolRecord, entity, rows, options = {}) {
  if (!ACCOUNTING_IMPORT_ENTITIES.has(entity)) {
    throw new Error(`Unsupported accounting import entity: ${entity}`);
  }
  if (!Array.isArray(rows)) {
    throw new Error('rows must be an array.');
  }
  if (rows.length > MAX_IMPORT_BATCH) {
    throw new Error(`Maximum ${MAX_IMPORT_BATCH} rows per import batch.`);
  }

  const dryRun = Boolean(options.dryRun);
  const duplicateMode = options.duplicateMode === 'update' ? 'update' : 'skip';
  const defaultState = schoolRecord?.gstProfile?.stateCode || '01';
  const todayIso = new Date().toISOString().slice(0, 10);
  const results = [];
  let changed = false;

  if (entity === 'vendors') {
    ledger.vendors = Array.isArray(ledger.vendors) ? ledger.vendors : [];
    const byKey = new Map();
    for (const v of ledger.vendors) {
      if (v.gstin) byKey.set(`gst:${v.gstin.toUpperCase()}`, v);
      if (v.name) byKey.set(`name:${v.name.toLowerCase()}`, v);
    }

    const seenInBatch = new Set();
    rows.forEach((raw, idx) => {
      const rowNumber = idx + 1;
      const name = cleanStr(raw?.name, 90);
      const gstin = cleanStr(raw?.gstin, 15).toUpperCase().replace(/\s+/g, '');
      const stateCode = cleanStr(raw?.stateCode, 2) || (gstin.length >= 2 ? gstin.slice(0, 2) : defaultState);
      const category = cleanStr(raw?.category, 60) || 'General Supplier';
      const phone = cleanStr(raw?.phone, 24);
      const email = cleanStr(raw?.email, 100);

      if (!name) {
        results.push(makeResult(rowNumber, 'error', '', 'Vendor name is required.'));
        return;
      }
      if (gstin && !/^[0-9A-Z]{15}$/.test(gstin)) {
        results.push(makeResult(rowNumber, 'error', name, 'GSTIN must be 15 alphanumeric characters (or leave blank).'));
        return;
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        results.push(makeResult(rowNumber, 'error', name, 'Invalid email format.'));
        return;
      }

      const key = gstin ? `gst:${gstin}` : `name:${name.toLowerCase()}`;
      if (seenInBatch.has(key)) {
        results.push(makeResult(rowNumber, 'skip', name, 'Duplicate vendor row within this import batch.'));
        return;
      }
      seenInBatch.add(key);

      const existing = byKey.get(gstin ? `gst:${gstin}` : '') || byKey.get(`name:${name.toLowerCase()}`);
      if (existing) {
        if (duplicateMode === 'skip') {
          results.push(makeResult(rowNumber, 'skip', name, 'Vendor already exists (skipped).'));
          return;
        }
        if (!dryRun) {
          existing.name = name;
          if (gstin) existing.gstin = gstin;
          existing.stateCode = stateCode;
          existing.category = category;
          if (phone) existing.phone = phone;
          if (email) existing.email = email;
          changed = true;
        }
        results.push(makeResult(rowNumber, 'update', name, `Will update existing vendor (${stateCode}).`));
        return;
      }

      const vendor = {
        id: `vnd-${Date.now()}-${idx}`,
        name,
        gstin,
        stateCode,
        category,
        phone,
        email,
      };
      if (!dryRun) {
        ledger.vendors.push(vendor);
        changed = true;
      }
      if (gstin) byKey.set(`gst:${gstin}`, vendor);
      byKey.set(`name:${name.toLowerCase()}`, vendor);
      results.push(makeResult(rowNumber, 'create', name, `${category} · State ${stateCode}${gstin ? ` · ${gstin}` : ''}`));
    });
  } else if (entity === 'accounts') {
    ledger.accounts = Array.isArray(ledger.accounts) ? ledger.accounts : [];
    const byCode = new Map(ledger.accounts.map((a) => [String(a.code).trim().toLowerCase(), a]));
    const seenInBatch = new Set();

    rows.forEach((raw, idx) => {
      const rowNumber = idx + 1;
      const code = cleanStr(raw?.code, 12);
      const name = cleanStr(raw?.name, 80);
      const rawType = cleanStr(raw?.type, 24);
      const type = VALID_ACCOUNT_TYPES.has(rawType)
        ? rawType
        : ACCOUNT_TYPE_MAP[rawType.toLowerCase()] || '';
      const openingBalance = parseMoney(raw?.openingBalance, 0);
      const rawGst = String(raw?.defaultGstRate ?? '').trim();
      const gstNum = rawGst ? Number(rawGst.replace(/%/g, '')) : 0;

      if (!code || !name || !type) {
        results.push(makeResult(rowNumber, 'error', name || code, 'Account code, name, and valid type (Asset/Liability/Equity/Income/Expense) are required.'));
        return;
      }
      if (!Number.isFinite(openingBalance)) {
        results.push(makeResult(rowNumber, 'error', `${code} ${name}`, 'Opening balance must be a valid number.'));
        return;
      }
      if (rawGst && !GST_SLABS.includes(gstNum)) {
        results.push(makeResult(rowNumber, 'error', `${code} ${name}`, `GST rate must be one of: ${GST_SLABS.join(', ')}.`));
        return;
      }

      const normCode = code.toLowerCase();
      if (seenInBatch.has(normCode)) {
        results.push(makeResult(rowNumber, 'skip', `${code} ${name}`, 'Duplicate account code in this batch.'));
        return;
      }
      seenInBatch.add(normCode);

      const group = cleanStr(raw?.group, 40) || type;
      const defaultSac = cleanStr(raw?.defaultSac, 10);
      const defaultGstRate = GST_SLABS.includes(gstNum) ? gstNum : 0;
      const taxExempt = raw?.taxExempt !== undefined && String(raw.taxExempt).trim() !== ''
        ? parseBool(raw.taxExempt, defaultGstRate === 0)
        : defaultGstRate === 0;

      const existing = byCode.get(normCode);
      if (existing) {
        if (duplicateMode === 'skip') {
          results.push(makeResult(rowNumber, 'skip', `${code} ${name}`, 'Account code already exists (skipped).'));
          return;
        }
        if (existing.system) {
          results.push(makeResult(rowNumber, 'skip', `${code} ${name}`, 'System account cannot be overwritten.'));
          return;
        }
        if (!dryRun) {
          existing.name = name;
          existing.type = type;
          existing.group = group;
          existing.openingBalance = openingBalance;
          if (defaultSac) existing.defaultSac = defaultSac;
          existing.defaultGstRate = defaultGstRate;
          existing.taxExempt = taxExempt;
          changed = true;
        }
        results.push(makeResult(rowNumber, 'update', `${code} ${name}`, `Update ${type} · Opening ₹${openingBalance}`));
        return;
      }

      const acc = {
        code,
        name,
        type,
        group,
        system: false,
        openingBalance,
        defaultSac,
        defaultGstRate,
        taxExempt,
      };
      if (!dryRun) {
        ledger.accounts.push(acc);
        changed = true;
      }
      byCode.set(normCode, acc);
      results.push(makeResult(rowNumber, 'create', `${code} ${name}`, `${type} · Opening ₹${openingBalance}`));
    });

    if (!dryRun && changed) {
      ledger.accounts.sort((a, b) => String(a.code).localeCompare(String(b.code)));
    }
  } else if (entity === 'payroll') {
    ledger.payrollStructures = Array.isArray(ledger.payrollStructures) ? ledger.payrollStructures : [];
    const byName = new Map(
      ledger.payrollStructures.map((e) => [String(e.employeeName || '').trim().toLowerCase(), e])
    );
    const seenInBatch = new Set();

    rows.forEach((raw, idx) => {
      const rowNumber = idx + 1;
      const employeeName = cleanStr(raw?.employeeName, 80);
      const designation = cleanStr(raw?.designation, 60) || 'Staff';
      const basic = parseMoney(raw?.basic, NaN);
      const hra = parseMoney(raw?.hra, 0);
      const allowances = parseMoney(raw?.allowances, 0);
      const ptMonthly = parseMoney(raw?.ptMonthly, 0);
      const tdsMonthly = parseMoney(raw?.tdsMonthly, 0);
      const pfApplicable = parseBool(raw?.pfApplicable, true);
      const esiApplicable = parseBool(raw?.esiApplicable, false);

      if (!employeeName) {
        results.push(makeResult(rowNumber, 'error', '', 'Employee name is required.'));
        return;
      }
      if (!Number.isFinite(basic) || basic <= 0) {
        results.push(makeResult(rowNumber, 'error', employeeName, 'Basic pay must be a positive number.'));
        return;
      }
      if (
        !Number.isFinite(hra) || hra < 0 ||
        !Number.isFinite(allowances) || allowances < 0 ||
        !Number.isFinite(ptMonthly) || ptMonthly < 0 ||
        !Number.isFinite(tdsMonthly) || tdsMonthly < 0
      ) {
        results.push(makeResult(rowNumber, 'error', employeeName, 'HRA, allowances, PT, and TDS must be non-negative numbers.'));
        return;
      }

      const normName = employeeName.toLowerCase();
      if (seenInBatch.has(normName)) {
        results.push(makeResult(rowNumber, 'skip', employeeName, 'Duplicate employee row in this batch.'));
        return;
      }
      seenInBatch.add(normName);

      const gross = round2(basic + hra + allowances);
      const existing = byName.get(normName);
      if (existing) {
        if (duplicateMode === 'skip') {
          results.push(makeResult(rowNumber, 'skip', employeeName, 'Employee salary structure already exists (skipped).'));
          return;
        }
        if (!dryRun) {
          existing.designation = designation;
          existing.basic = basic;
          existing.hra = hra;
          existing.allowances = allowances;
          existing.pfApplicable = pfApplicable;
          existing.esiApplicable = esiApplicable;
          existing.ptMonthly = ptMonthly;
          existing.tdsMonthly = tdsMonthly;
          changed = true;
        }
        results.push(makeResult(rowNumber, 'update', employeeName, `Update salary · Gross ₹${gross}`));
        return;
      }

      const emp = {
        id: `emp-${Date.now()}-${idx}`,
        employeeName,
        designation,
        basic,
        hra,
        allowances,
        pfApplicable,
        esiApplicable,
        ptMonthly,
        tdsMonthly,
      };
      if (!dryRun) {
        ledger.payrollStructures.push(emp);
        changed = true;
      }
      byName.set(normName, emp);
      results.push(makeResult(rowNumber, 'create', employeeName, `${designation} · Gross ₹${gross}`));
    });
  } else if (entity === 'assets') {
    ledger.assets = Array.isArray(ledger.assets) ? ledger.assets : [];
    const byKey = new Map();
    for (const a of ledger.assets) {
      byKey.set(`${String(a.name || '').trim().toLowerCase()}|${a.purchaseDate || ''}`, a);
      byKey.set(String(a.name || '').trim().toLowerCase(), a);
    }
    const seenInBatch = new Set();

    rows.forEach((raw, idx) => {
      const rowNumber = idx + 1;
      const name = cleanStr(raw?.name, 100);
      const category = cleanStr(raw?.category, 50) || 'Equipment';
      const accountCode = cleanStr(raw?.accountCode, 12) || '1510';
      const purchaseDate = normalizeDate(raw?.purchaseDate, todayIso);
      const cost = parseMoney(raw?.cost, NaN);
      const salvageValue = parseMoney(raw?.salvageValue, 0);
      const accumulatedDepreciation = parseMoney(raw?.accumulatedDepreciation, 0);
      const usefulLifeRaw = String(raw?.usefulLifeYears ?? '').trim();
      const usefulLifeYears = usefulLifeRaw ? Number(usefulLifeRaw) : 5;
      const methodRaw = cleanStr(raw?.method, 10).toUpperCase();
      const method = methodRaw === 'WDV' ? 'WDV' : 'SLM';
      const wdvRaw = String(raw?.wdvRatePct ?? '').replace(/%/g, '').trim();
      const wdvRatePct = wdvRaw ? Number(wdvRaw) : 20;

      if (!name) {
        results.push(makeResult(rowNumber, 'error', '', 'Asset name is required.'));
        return;
      }
      if (!Number.isFinite(cost) || cost <= 0) {
        results.push(makeResult(rowNumber, 'error', name, 'Asset cost must be a positive number.'));
        return;
      }
      if (!Number.isFinite(salvageValue) || salvageValue < 0 || salvageValue > cost) {
        results.push(makeResult(rowNumber, 'error', name, 'Salvage value must be between 0 and cost.'));
        return;
      }
      if (!Number.isFinite(accumulatedDepreciation) || accumulatedDepreciation < 0 || accumulatedDepreciation > cost) {
        results.push(makeResult(rowNumber, 'error', name, 'Accumulated depreciation must be between 0 and cost.'));
        return;
      }
      if (!Number.isFinite(usefulLifeYears) || usefulLifeYears < 1) {
        results.push(makeResult(rowNumber, 'error', name, 'Useful life must be at least 1 year.'));
        return;
      }

      const key = `${name.toLowerCase()}|${purchaseDate}`;
      if (seenInBatch.has(key)) {
        results.push(makeResult(rowNumber, 'skip', name, 'Duplicate asset row in this batch.'));
        return;
      }
      seenInBatch.add(key);

      const safeWdv = Number.isFinite(wdvRatePct) ? Math.max(1, Math.min(80, wdvRatePct)) : 20;
      const existing = byKey.get(key) || byKey.get(name.toLowerCase());
      if (existing) {
        if (duplicateMode === 'skip') {
          results.push(makeResult(rowNumber, 'skip', name, 'Asset already exists (skipped).'));
          return;
        }
        if (!dryRun) {
          existing.category = category;
          existing.accountCode = accountCode;
          existing.purchaseDate = purchaseDate;
          existing.cost = cost;
          existing.salvageValue = salvageValue;
          existing.usefulLifeYears = usefulLifeYears;
          existing.method = method;
          existing.wdvRatePct = safeWdv;
          existing.accumulatedDepreciation = accumulatedDepreciation;
          changed = true;
        }
        results.push(makeResult(rowNumber, 'update', name, `Update ${method} · Cost ₹${cost}`));
        return;
      }

      const asset = {
        id: `ast-${Date.now()}-${idx}`,
        name,
        category,
        accountCode,
        purchaseDate,
        cost,
        salvageValue,
        usefulLifeYears,
        method,
        wdvRatePct: safeWdv,
        accumulatedDepreciation,
      };
      if (!dryRun) {
        ledger.assets.push(asset);
        changed = true;
      }
      byKey.set(key, asset);
      byKey.set(name.toLowerCase(), asset);
      results.push(makeResult(rowNumber, 'create', name, `${category} · ${method} · Cost ₹${cost}`));
    });
  }

  const out = finalizeResult(entity, dryRun, results);
  return { ...out, changed };
}
